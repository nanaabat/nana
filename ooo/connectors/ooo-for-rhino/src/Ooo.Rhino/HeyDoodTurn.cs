namespace Ooo.Rhino;

/// <summary>
/// Whose turn. "my turn" shows the sketch tools: pen, pointer, eraser, undo, size.
/// The ink is chrome only. It never adds, moves, or hides Working geometry.
/// "your turn" takes the tools away.
/// </summary>
internal static class HeyDoodTurn
{
    private static bool _yours;

    /// <summary>True while the person holds the pen.</summary>
    public static bool IsYourTurn => _yours;

    public static void MyTurn()
    {
        _yours = true;
        HeyDoodSketch.ShowSession();
    }

    public static void YourTurn()
    {
        _yours = false;
        HeyDoodIdea.Clear();
        HeyDoodOverlay.DropSuggest();
        HeyDoodSketch.HideSession();
    }

    public static void Hide()
    {
        _yours = false;
        HeyDoodIdea.Clear();
        HeyDoodOverlay.DropSuggest();
        HeyDoodSketch.HideSession();
    }
}
