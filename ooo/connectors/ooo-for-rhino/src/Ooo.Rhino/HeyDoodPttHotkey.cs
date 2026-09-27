using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;

namespace Ooo.Rhino;

/// <summary>
/// Push-to-talk chord while Rhino is foreground. Win+D is tried first; falls back when the hook cannot arm.
/// Does not run on EndCommand. Low-level hook lives on a background STA thread with a message pump.
/// </summary>
internal static class HeyDoodPttHotkey
{
    const int WhKeyboardLl = 13;
    const int WmKeydown = 0x0100;
    const int WmKeyup = 0x0101;
    const int WmSyskeydown = 0x0104;
    const int WmSyskeyup = 0x0105;
    const int VkLwin = 0x5B;
    const int VkRwin = 0x5C;
    const int VkControl = 0x11;
    const int VkShift = 0x10;
    const int VkMenu = 0x12;

    delegate IntPtr LowLevelKeyboardProc(int nCode, IntPtr wParam, IntPtr lParam);

    [StructLayout(LayoutKind.Sequential)]
    struct KbdLlHookStruct
    {
        public uint VkCode;
        public uint ScanCode;
        public uint Flags;
        public uint Time;
        public IntPtr DwExtraInfo;
    }

    [DllImport("user32.dll", SetLastError = true)]
    static extern IntPtr SetWindowsHookEx(int idHook, LowLevelKeyboardProc lpfn, IntPtr hMod, uint dwThreadId);

    [DllImport("user32.dll", SetLastError = true)]
    static extern bool UnhookWindowsHookEx(IntPtr hhk);

    [DllImport("user32.dll")]
    static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    static extern IntPtr GetModuleHandle(string? lpModuleName);

    [DllImport("user32.dll")]
    static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll")]
    static extern bool PeekMessage(out NativeMsg lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax, uint wRemoveMsg);

    [DllImport("user32.dll")]
    static extern bool TranslateMessage(ref NativeMsg lpMsg);

    [DllImport("user32.dll")]
    static extern IntPtr DispatchMessage(ref NativeMsg lpMsg);

    [StructLayout(LayoutKind.Sequential)]
    struct NativeMsg
    {
        public IntPtr Hwnd;
        public uint Message;
        public IntPtr WParam;
        public IntPtr LParam;
        public uint Time;
        public int X;
        public int Y;
    }

    sealed class ChordSpec
    {
        public ChordSpec(HashSet<int> keys, string label)
        {
            Keys = keys;
            Label = label;
        }

        public HashSet<int> Keys { get; }
        public string Label { get; }
    }

    static readonly object Gate = new();
    static Thread? _thread;
    static IntPtr _hook = IntPtr.Zero;
    static LowLevelKeyboardProc? _proc;
    static ChordSpec? _activeChord;
    static string _activeLabel = "";
    static readonly HashSet<int> _down = new();
    static volatile bool _chordHeld;
    static Action? _onPress;
    static Action? _onRelease;
    static int _pid;

    public static string ActiveChordLabel => _activeLabel;

    public static string? Start(HeyDoodConfig.PttSettings settings, Action onPress, Action onRelease)
    {
        Stop();
        if (!RuntimeInformation.IsOSPlatform(OSPlatform.Windows))
            return "Push-to-talk needs Windows.";
        _onPress = onPress;
        _onRelease = onRelease;
        _pid = Process.GetCurrentProcess().Id;
        var candidates = new List<string> { settings.Chord };
        candidates.AddRange(settings.FallbackChords);
        ChordSpec? picked = null;
        foreach (var label in candidates)
        {
            var spec = ParseChord(label);
            if (spec is not null)
            {
                picked = spec;
                _activeLabel = label;
                break;
            }
        }
        if (picked is null) return "Doud could not parse the push-to-talk chord.";
        _activeChord = picked;
        var started = new ManualResetEventSlim(false);
        string? error = null;
        _thread = new Thread(() =>
        {
            try
            {
                _proc = HookCallback;
                var module = GetModuleHandle(null);
                _hook = SetWindowsHookEx(WhKeyboardLl, _proc, module, 0);
                if (_hook == IntPtr.Zero)
                {
                    error = "Doud could not register push-to-talk. Try Ctrl+Shift+D in ~/.esi/hey-dood.json.";
                    return;
                }
                started.Set();
                while (_hook != IntPtr.Zero)
                {
                    while (PeekMessage(out var msg, IntPtr.Zero, 0, 0, 1))
                    {
                        TranslateMessage(ref msg);
                        DispatchMessage(ref msg);
                    }
                    Thread.Sleep(10);
                }
            }
            catch (Exception ex)
            {
                error = "Doud push-to-talk stopped: " + ex.GetBaseException().Message;
            }
            finally
            {
                started.Set();
                if (_hook != IntPtr.Zero)
                {
                    try { UnhookWindowsHookEx(_hook); } catch { /* ignore */ }
                    _hook = IntPtr.Zero;
                }
            }
        })
        {
            IsBackground = true,
            Name = "Doud PTT",
        };
        _thread.SetApartmentState(ApartmentState.STA);
        _thread.Start();
        started.Wait(TimeSpan.FromSeconds(3));
        return error;
    }

    public static void Stop()
    {
        lock (Gate)
        {
            if (_chordHeld)
            {
                _chordHeld = false;
                try { _onRelease?.Invoke(); } catch { /* ignore */ }
            }
            _down.Clear();
            if (_hook != IntPtr.Zero)
            {
                try { UnhookWindowsHookEx(_hook); } catch { /* ignore */ }
                _hook = IntPtr.Zero;
            }
            _proc = null;
            _activeChord = null;
            _activeLabel = "";
            _onPress = null;
            _onRelease = null;
        }
        var thread = _thread;
        _thread = null;
        if (thread is not null && thread.IsAlive && Thread.CurrentThread != thread)
            thread.Join(TimeSpan.FromSeconds(2));
    }

    static IntPtr HookCallback(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0 && _activeChord is not null)
        {
            var msg = wParam.ToInt32();
            var down = msg is WmKeydown or WmSyskeydown;
            var up = msg is WmKeyup or WmSyskeyup;
            if (down || up)
            {
                var data = Marshal.PtrToStructure<KbdLlHookStruct>(lParam);
                var vk = NormalizeVk((int)data.VkCode);
                if (down) _down.Add(vk);
                else _down.Remove(vk);

                if (RhinoForeground())
                {
                    var matched = ChordMatched(_activeChord);
                    if (matched && !_chordHeld)
                    {
                        _chordHeld = true;
                        try { _onPress?.Invoke(); } catch { /* ignore */ }
                    }
                    else if (_chordHeld && (!matched || up && _activeChord.Keys.Contains(vk)))
                    {
                        _chordHeld = false;
                        try { _onRelease?.Invoke(); } catch { /* ignore */ }
                    }
                }
                else if (_chordHeld)
                {
                    _chordHeld = false;
                    _down.Clear();
                    try { _onRelease?.Invoke(); } catch { /* ignore */ }
                }
            }
        }
        return CallNextHookEx(_hook, nCode, wParam, lParam);
    }

    static bool ChordMatched(ChordSpec chord)
    {
        foreach (var k in chord.Keys)
        {
            if (!_down.Contains(k)) return false;
        }
        return true;
    }

    static bool RhinoForeground()
    {
        var fg = GetForegroundWindow();
        if (fg == IntPtr.Zero) return false;
        GetWindowThreadProcessId(fg, out var pid);
        return pid == _pid;
    }

    static int NormalizeVk(int vk)
    {
        if (vk is VkLwin or VkRwin) return VkLwin;
        if (vk is 0xA2 or 0xA3) return VkControl;
        if (vk is 0xA0 or 0xA1) return VkShift;
        if (vk is 0xA4 or 0xA5) return VkMenu;
        return vk;
    }

    static ChordSpec? ParseChord(string? label)
    {
        if (string.IsNullOrWhiteSpace(label)) return null;
        var keys = new HashSet<int>();
        foreach (var raw in label.Split('+'))
        {
            var part = raw.Trim();
            if (part.Length == 0) continue;
            var p = part.ToUpperInvariant();
            switch (p)
            {
                case "WIN":
                case "WINDOWS":
                    keys.Add(VkLwin);
                    break;
                case "CTRL":
                case "CONTROL":
                    keys.Add(VkControl);
                    break;
                case "SHIFT":
                    keys.Add(VkShift);
                    break;
                case "ALT":
                case "MENU":
                    keys.Add(VkMenu);
                    break;
                default:
                    if (p.Length == 1)
                        keys.Add(char.ToUpperInvariant(p[0]));
                    else
                        return null;
                    break;
            }
        }
        return keys.Count == 0 ? null : new ChordSpec(keys, label.Trim());
    }
}
