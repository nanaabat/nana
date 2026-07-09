# Illustrator Echo — distribution

## Student path (production): CEP

Third-party **UXP is not publicly available** for Illustrator (Adobe internal only). Students cannot use Plugins → Development or UXP Developer Tool.

**Echo ships a CEP extension** instead:

| Step | Action |
|------|--------|
| Install | Run `EchoSetup-Illustrator-v*.cmd` from Esi `/echo` |
| Location | `%APPDATA%\Adobe\CEP\extensions\com.esi.echo.illustrator` |
| Open panel | **Window → Extensions → OOO History** |
| Connect | Save `.ai` file → Connect in panel |

EchoSetup also sets `PlayerDebugMode=1` for CSXS.11–13 (required for unsigned beta CEP).

## Legacy / internal: UXP

`connectors/ooo-for-adobe/illustrator/dist/` — UXP plugin for Adobe prerelease / QA only. Download `?format=zip` or `?format=ccx`. Not for students.

## Build CEP bundle

```powershell
cd connectors/ooo-for-adobe/illustrator-cep
.\scripts\pack-cep.ps1
```

Output: `new/esi/data/illustrator-beta/echo-illustrator-cep.zip`

## Future

When Adobe opens public UXP for ILST, port panel back to UXP and use signed `.ccx` + UPIA (Rhino-like one-click). Until then, CEP is the supported student framework per Adobe's public extensibility docs.
