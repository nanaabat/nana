# OOO Schemas

Machine-readable type definitions for OOO core types and protocol messages.

**Schema version:** `0.1.0-draft`  
**JSON Schema draft:** 2020-12

## Files

| Schema | Description |
|--------|-------------|
| [common.json](common.json) | Shared identifiers, vectors, transforms, enums |
| [geometry-descriptor.json](geometry-descriptor.json) | GeometryDescriptor, TopologySignature, ChangeSummary |
| [geometry-buffer.json](geometry-buffer.json) | GeometryRef and canonical buffer metadata |
| [spatial-entity.json](spatial-entity.json) | SpatialEntity, Relation, Configuration |
| [deltas.json](deltas.json) | Channel delta types |
| [cognition.json](cognition.json) | Intent, Decision, Comment, Review |
| [record.json](record.json) | Record — atomic unit of memory |
| [protocol.json](protocol.json) | API request/response envelopes |

## Usage

Schemas use `$ref` between files. Validate with any JSON Schema 2020-12 compatible validator:

```bash
# Example with ajv-cli (if installed)
ajv validate -s record.json -d ../examples/record-minimal.json
```

## Conventions

- All spatial quantities are **meters** unless noted
- Timestamps are **ISO 8601** UTC strings
- IDs are opaque strings; recommended formats:
  - `NodeId`: `node_<ulid>`
  - `RecordId`: `rec_<ulid>`
  - `TimelineId`: `tl_<ulid>`
  - `ProjectId`: `proj_<ulid>`
- `content_hash` format: `sha256:<hex>`

## Related

- [Geometry Descriptor Spec](../docs/geometry-descriptor-spec.md)
- [Protocol](../docs/protocol.md)
- [Primitives](../docs/primitives.md)
