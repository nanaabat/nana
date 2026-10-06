namespace Ooo.Rhino;

/// <summary>
/// Shared pen while a design idea is up. Yes points at a tool.
/// No keeps the history and waits for another sketch. Nothing enters the file.
/// </summary>
internal static class HeyDoodIdea
{
    public static bool Waiting { get; private set; }

    public static void Hold() => Waiting = true;

    public static void Clear() => Waiting = false;
}
