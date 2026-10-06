using System;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>
/// Our vision teacher. Posts the view and the phrase to Esi.
/// Esi holds the model key. This client never stores the image.
/// </summary>
internal static class HeyDoodVision
{
    public static async Task<HeyDoodCoach.Lesson?> AskAsync(
        string host,
        string utterance,
        byte[]? jpeg,
        HeyDoodCoach.WorkContext? context = null)
    {
        var app = EsiPlatformClient.AppUrl;
        if (string.IsNullOrWhiteSpace(app)) return null;
        if (string.IsNullOrWhiteSpace(EsiPlatformClient.AccessToken) && !EsiPlatformClient.HasDeviceLease)
            return null;
        try
        {
            using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(25) };
            var url = app.TrimEnd('/') + "/api/dood/hey";
            using var request = new HttpRequestMessage(HttpMethod.Post, url);
            if (!string.IsNullOrWhiteSpace(EsiPlatformClient.AccessToken))
                request.Headers.TryAddWithoutValidation("Authorization", "Bearer " + EsiPlatformClient.AccessToken);
            if (!string.IsNullOrWhiteSpace(EsiPlatformClient.DeviceLeaseToken))
                request.Headers.TryAddWithoutValidation("x-echo-device-lease", EsiPlatformClient.DeviceLeaseToken);
            var body = new
            {
                host,
                utterance,
                image_base64 = jpeg is null ? null : Convert.ToBase64String(jpeg),
                image_media_type = jpeg is null ? null : "image/jpeg",
                context = context is null
                    ? null
                    : new
                    {
                        vault_title = context.VaultTitle,
                        sheet_name = context.SheetName,
                        last_seal = context.LastSeal,
                        seal_count = context.SealCount,
                        moment_count = context.MomentCount,
                        recent_moments = context.RecentMoments,
                        geometry_note = context.GeometryNote,
                        doing = context.Doing,
                        howto = context.HowTo,
                    },
            };
            request.Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json");
            using var response = await http.SendAsync(request).ConfigureAwait(false);
            if (!response.IsSuccessStatusCode) return null;
            var json = await response.Content.ReadAsStringAsync().ConfigureAwait(false);
            return HeyDoodCoach.ParseVision(host, json);
        }
        catch
        {
            return null;
        }
    }
}
