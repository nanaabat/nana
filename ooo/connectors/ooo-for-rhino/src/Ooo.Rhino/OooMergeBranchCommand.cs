using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Marriage — fold the active branch into a chosen ancestor (merge back).</summary>
[Guid("C8D9E0F1-A2B3-4C5D-8E9F-0A1B2C3D4E5F")]
public class OooMergeBranchCommand : Command
{
    public override string EnglishName => "OooMergeBranch";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        if (!OooRhinoFeature.EchoBranchEnabled)
        {
            RhinoApp.WriteLine(
                "OOO merge needs Echo History (Echo 1.5 Memory or any combo that includes Echo).");
            return Result.Nothing;
        }

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            RhinoApp.WriteLine("OOO client not initialized.");
            return Result.Failure;
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        var result = MergeBackService.TryMergeIntoParent(doc, session, plugin.Client);
        if (!result.Ok)
        {
            RhinoApp.WriteLine($"OOO merge failed: {result.Error}");
            return Result.Nothing;
        }

        if (!string.IsNullOrEmpty(result.Error))
            RhinoApp.WriteLine($"OOO merge warning: {result.Error}");

        return Result.Success;
    }
}
