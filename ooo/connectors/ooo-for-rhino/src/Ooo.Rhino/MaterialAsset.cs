using System;
using System.IO;
using System.Text.Json;
using Rhino;
using Rhino.DocObjects;
using Rhino.Render;

namespace Ooo.Rhino;

/// <summary>
/// MVP 1C+ — engine-agnostic capture/restore of a Rhino render material. Every render material
/// (Rhino PBR, V-Ray, Enscape, ...) is a <see cref="RenderContent"/>, so we serialize WHATEVER content is
/// assigned via <c>SaveToFile(..., AlwaysEmbed)</c> — which packs the full content tree AND its textures
/// into one self-contained .rmtl byte stream — then store that blob in the content-addressed pool. There is
/// NO per-engine logic: we never inspect or branch on the material type. Restore reverses it with
/// <c>LoadFromFile</c> and assigns the material back to the object.
/// </summary>
public static class MaterialAsset
{
    /// <summary>Serialize a render material (with embedded textures) to a portable .rmtl byte stream.</summary>
    public static byte[]? Serialize(RenderMaterial material)
    {
        if (material is null) return null;

        var tmp = Path.Combine(Path.GetTempPath(), $"ooo_mat_{Guid.NewGuid():N}.rmtl");
        try
        {
#if RHINO7
            // Rhino 7 SDK lacks SaveToFile(EmbedFilesChoice); spatial beta still ships without material blobs.
            return null;
#else
            if (!material.SaveToFile(tmp, RenderContent.EmbedFilesChoice.AlwaysEmbed))
                return null;
            return File.ReadAllBytes(tmp);
#endif
        }
        catch
        {
            return null;
        }
        finally
        {
            TryDelete(tmp);
        }
    }

    /// <summary>Rebuild a render material from a .rmtl byte stream (textures come back from the embed).</summary>
    public static RenderMaterial? Deserialize(byte[]? bytes)
    {
        if (bytes is null || bytes.Length == 0) return null;

        var tmp = Path.Combine(Path.GetTempPath(), $"ooo_mat_{Guid.NewGuid():N}.rmtl");
        try
        {
            File.WriteAllBytes(tmp, bytes);
            return RenderContent.LoadFromFile(tmp) as RenderMaterial;
        }
        catch
        {
            return null;
        }
        finally
        {
            TryDelete(tmp);
        }
    }

    /// <summary>Make a material persistent in the document and assign it to the object.</summary>
    public static bool AssignToObject(RhinoDoc doc, RhinoObject obj, RenderMaterial material)
    {
        if (material is null) return false;
        doc.RenderMaterials.Add(material);
        obj.RenderMaterial = material;
        return obj.CommitChanges();
    }

    /// <summary>Make a material persistent in the document and assign it to a layer (ByLayer source).
    /// In Rhino 8 layer property changes apply immediately (CommitChanges is a no-op).</summary>
    public static bool AssignToLayer(RhinoDoc doc, Layer layer, RenderMaterial material)
    {
        if (material is null) return false;
        doc.RenderMaterials.Add(material);
        layer.RenderMaterial = material;
        return true;
    }

    /// <summary>
    /// Cheap change fingerprint for an object's render material — the cached content render hash, or 0 when
    /// the object has no render material. Used to decide when a material actually changed without serializing.
    /// </summary>
    public static ulong Fingerprint(RhinoObject obj)
    {
        try
        {
            return obj.RenderMaterial?.RenderHash ?? 0UL;
        }
        catch
        {
            return 0UL;
        }
    }

    /// <summary>Remove render material assignment so Land can revert before a material was recorded.</summary>
    public static bool ClearFromObject(RhinoDoc doc, RhinoObject obj)
    {
        try
        {
            obj.RenderMaterial = null;
            return obj.CommitChanges();
        }
        catch
        {
            return false;
        }
    }

    /// <summary>Remove layer render material when landing before a layer material was assigned.</summary>
    public static bool ClearFromLayer(Layer layer)
    {
        try
        {
            layer.RenderMaterialIndex = -1;
            return true;
        }
        catch
        {
            return false;
        }
    }

    /// <summary>The JSON value stored in the Core's appearance.properties["material"] for a material blob.</summary>
    public static string BlobJson(string contentHash, string? name, ulong fingerprint)
    {
        var nm = JsonSerializer.Serialize(name ?? "");
        var h = JsonSerializer.Serialize(contentHash);
        return $"{{\"blob\":{h},\"name\":{nm},\"hash\":\"{fingerprint}\"}}";
    }

    private static void TryDelete(string path)
    {
        try
        {
            if (File.Exists(path)) File.Delete(path);
        }
        catch
        {
            // best-effort temp cleanup
        }
    }
}
