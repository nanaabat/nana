using System;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>
/// Neural reply audio from Esi. The command line keeps the spelling Doud.
/// This call sends that display text. The server pronounces it dude.
/// Nothing is written to disk.
/// </summary>
internal static class HeyDoodSpeech
{
    public static async Task<byte[]?> TryWavAsync(string displayText)
    {
        var app = EsiPlatformClient.AppUrl;
        if (string.IsNullOrWhiteSpace(app) || string.IsNullOrWhiteSpace(displayText)) return null;
        if (string.IsNullOrWhiteSpace(EsiPlatformClient.AccessToken) && !EsiPlatformClient.HasDeviceLease)
            return null;
        try
        {
            using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(20) };
            using var request = new HttpRequestMessage(HttpMethod.Post, app.TrimEnd('/') + "/api/dood/speak");
            if (!string.IsNullOrWhiteSpace(EsiPlatformClient.AccessToken))
                request.Headers.TryAddWithoutValidation("Authorization", "Bearer " + EsiPlatformClient.AccessToken);
            if (!string.IsNullOrWhiteSpace(EsiPlatformClient.DeviceLeaseToken))
                request.Headers.TryAddWithoutValidation("x-echo-device-lease", EsiPlatformClient.DeviceLeaseToken);
            request.Content = new StringContent(
                JsonSerializer.Serialize(new { text = displayText }),
                Encoding.UTF8,
                "application/json");
            using var response = await http.SendAsync(request).ConfigureAwait(false);
            if (!response.IsSuccessStatusCode) return null;
            var media = response.Content.Headers.ContentType?.MediaType ?? "";
            if (media.IndexOf("audio", StringComparison.OrdinalIgnoreCase) < 0
                && media.IndexOf("octet-stream", StringComparison.OrdinalIgnoreCase) < 0)
                return null;
            var bytes = await response.Content.ReadAsByteArrayAsync().ConfigureAwait(false);
            if (bytes.Length < 48 || bytes[0] != (byte)'R' || bytes[1] != (byte)'I') return null;
            return bytes;
        }
        catch
        {
            return null;
        }
    }
}
