# OOO Examples

Sample payloads for schema validation and integration tests.

| File | Description |
|------|-------------|
| [record-minimal.json](record-minimal.json) | Spatial-only record with decision memory |
| [submit-record-request.json](submit-record-request.json) | Material delta submit (no new geometry blobs) |

## Validate against schemas

```bash
# With ajv-cli (npm install -g ajv-cli ajv-formats)
ajv validate -s ../schemas/record.json -d record-minimal.json --spec=draft2020
```

## Golden test chains (planned)

`tests/fixtures/chains/` will contain multi-record sequences with expected Configuration outputs.
