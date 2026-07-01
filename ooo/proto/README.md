# OOO Protobuf Definitions

gRPC service and message types mirroring [schemas/](../schemas/). JSON Schema remains the reference for REST; proto is the source of truth for gRPC clients.

**Package:** `ooo.v1`  
**Protocol version:** `0.1.0-draft`

## Files

| File | Contents |
|------|----------|
| [common.proto](ooo/v1/common.proto) | IDs, vectors, transforms, enums |
| [geometry.proto](ooo/v1/geometry.proto) | Descriptors, GeometryRef, buffers |
| [spatial.proto](ooo/v1/spatial.proto) | SpatialEntity, Relation, Configuration |
| [deltas.proto](ooo/v1/deltas.proto) | Channel deltas, conflicts |
| [cognition.proto](ooo/v1/cognition.proto) | Intent, Decision, Comment, Review |
| [record.proto](ooo/v1/record.proto) | Record, Timeline, Marker |
| [service.proto](ooo/v1/service.proto) | OOO gRPC service |

## Generate Code

```bash
# Go
protoc --go_out=. --go-grpc_out=. -I proto proto/ooo/v1/*.proto

# Rust (tonic)
# See implementation repo for build.rs

# TypeScript
# buf generate with es plugins
```

## JSON Interop

- REST API uses JSON matching [schemas/](../schemas/)
- Field names: proto `snake_case` = JSON `snake_case`
- Timestamps: proto `google.protobuf.Timestamp` = JSON ISO 8601 string
- Content hash: string `sha256:<hex>` in both

## Related

- [Protocol](../docs/protocol.md)
- [Implementation Plan](../docs/implementation-plan.md)
