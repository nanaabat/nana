# ooo-mesh-v1 Binary Specification

Canonical triangle mesh format for OOO geometry pool content-addressing.

**Format ID:** `ooo-mesh-v1`  
**Spec version:** `0.1.0-draft`  
**Endianness:** Little-endian  
**Hash:** `sha256` over all bytes **excluding** the footer

Related: [Geometry Descriptor Spec](../geometry-descriptor-spec.md) · [Storage](../storage.md)

---

## Design Goals

1. **Deterministic** — same mesh → same bytes → same hash (after canonicalization)
2. **Verifiable** — OOO validates declared hash on upload
3. **Simple** — Phase 0 implements triangles only; attributes optional
4. **Self-describing** — header carries precision and counts

---

## File Layout

```
┌──────────────────────────────────────┐
│ Header           32 bytes fixed      │
├──────────────────────────────────────┤
│ Vertices         vertex_count × stride│
├──────────────────────────────────────┤
│ Indices          index_count × 4 bytes│
├──────────────────────────────────────┤
│ Footer           32 bytes fixed      │
└──────────────────────────────────────┘
```

**Total size:** `32 + vertex_count × stride + index_count × 4 + 32`

---

## Header (32 bytes)

| Offset | Size | Field | Type | Description |
|--------|------|-------|------|-------------|
| 0 | 4 | magic | char[4] | `0x4D 0x4F 0x4F 0x4D` (`"MOOM"`) |
| 4 | 2 | version | uint16 | `1` |
| 6 | 2 | flags | uint16 | Attribute bitmask (see below) |
| 8 | 8 | precision | float64 | Quantization grid in meters |
| 16 | 4 | vertex_count | uint32 | Number of vertices |
| 20 | 4 | index_count | uint32 | Number of indices (multiple of 3) |
| 24 | 4 | vertex_stride | uint32 | Bytes per vertex record |
| 28 | 4 | reserved | uint32 | Must be `0` |

### Flags bitmask

| Bit | Name | Vertex includes |
|-----|------|-----------------|
| 0 | `HAS_NORMALS` | nx, ny, nz (float32 × 3) |
| 1 | `HAS_UVS` | u, v (float32 × 2) |
| 2 | `HAS_COLORS` | r, g, b, a (uint8 × 4) |
| 3–15 | reserved | Must be 0 |

### Vertex stride (computed)

```
base = 24   # x, y, z as float64 × 3
if HAS_NORMALS:  base += 12
if HAS_UVS:      base += 8
if HAS_COLORS:   base += 4
vertex_stride must equal header.vertex_stride
```

Phase 0 adapters may emit **positions only** (flags = 0, stride = 24).

---

## Vertices

Repeated `vertex_count` times. Each vertex:

| Field | Type | Condition |
|-------|------|-----------|
| x | float64 | always |
| y | float64 | always |
| z | float64 | always |
| nx, ny, nz | float32 | if HAS_NORMALS |
| u, v | float32 | if HAS_UVS |
| r, g, b, a | uint8 | if HAS_COLORS |

### Quantization rule

Before write, adapter quantizes each coordinate:

```
q(v) = round(v / precision) × precision
```

Apply `q()` to x, y, z. Normals are unitized after quantization if present.

---

## Indices

`index_count` × **uint32** little-endian triangle list.

- Must be multiple of 3
- Each triplet is one triangle
- **Winding:** counter-clockwise when viewed from outside (right-hand rule)
- All index values `< vertex_count`

---

## Footer (32 bytes)

| Offset | Size | Field | Type | Description |
|--------|------|-------|------|-------------|
| 0 | 32 | content_hash | char[32] | Raw SHA-256 digest (binary, not hex) |

### Hash computation

```
content_hash = SHA256(bytes[0 .. end_of_indices])
```

Footer bytes are **excluded** from the hash. On upload, OOO:

1. Reads blob without footer (or zeroes footer for hash)
2. Computes SHA-256
3. Compares to declared `GeometryRef.content_hash` (`sha256:<hex>`)
4. Compares footer digest to computed hash

---

## Canonicalization Pipeline

Adapters must execute in order before serialization:

```
1. Tessellate to project tolerance (record in provenance)
2. Convert units to meters
3. Weld vertices within precision distance
4. Quantize coordinates to precision grid
5. Sort vertices by (x, y, z) lexicographic
6. Remap indices to new vertex order
7. Ensure CCW winding per triangle (flip degenerate fixes)
8. Serialize to ooo-mesh-v1
9. Compute hash (exclude footer)
10. Write footer
```

Steps 5–6 ensure stable vertex ordering across sessions within one adapter.

---

## Validation Rules (OOO on ingest)

| Rule | Error code |
|------|------------|
| magic != MOOM | `BUFFER_FORMAT_UNKNOWN` |
| version != 1 | `BUFFER_FORMAT_UNKNOWN` |
| vertex_stride mismatch | `BUFFER_FORMAT_UNKNOWN` |
| index_count % 3 != 0 | `BUFFER_FORMAT_UNKNOWN` |
| index out of range | `BUFFER_FORMAT_UNKNOWN` |
| hash mismatch | `BLOB_HASH_MISMATCH` |
| precision > project max | `BUFFER_PRECISION_TOO_COARSE` |

---

## Example Hex Dump (minimal triangle)

One equilateral triangle in XY plane, precision = 0.001, no attributes.

```
Header:
  4D 4F 4F 4D          magic MOOM
  01 00                version 1
  00 00                flags none
  00 00 00 00 00 00 F0 3F   precision 1e-15? → use 0.001 example
  03 00 00 00          vertex_count 3
  03 00 00 00          index_count 3
  18 00 00 00          vertex_stride 24
  00 00 00 00          reserved

Vertices: 3 × 24 bytes (quantized positions)
Indices:  00 00 00 00  01 00 00 00  02 00 00 00

Footer: 32-byte SHA-256 digest
```

*(Production tests should use golden binary fixtures in `tests/fixtures/meshes/`.)*

---

## Reference Decoder Pseudocode

```python
def decode_ooo_mesh_v1(data: bytes) -> Mesh:
    magic, version, flags, precision, vc, ic, stride, _ = unpack_header(data[:32])
    assert magic == b"MOOM" and version == 1

    offset = 32
    vertices = []
    for _ in range(vc):
        x, y, z = unpack_float64x3(data[offset:offset+24])
        offset += stride
        vertices.append((x, y, z))

    indices = unpack_uint32_list(data[offset:offset + ic * 4])
    offset += ic * 4

    footer_hash = data[offset:offset+32]
    computed = sha256(data[:offset]).digest()
    assert footer_hash == computed

    return Mesh(vertices, indices, precision)
```

---

## Future Formats

| Format | Status |
|--------|--------|
| `ooo-curve-v1` | Planned — polyline control points |
| `ooo-profile-v1` | Planned — closed 2D polygon |
| `ooo-brep-v1` | Future — boundary representation |

Each format has its own spec document and magic bytes.

---

## Adapter Compliance (Phase 0)

Minimum for pool upload:

- [ ] Positions only (no attributes required)
- [ ] Quantization to declared precision
- [ ] CCW winding
- [ ] Hash matches declared `content_hash`
- [ ] `pool_has` checked before upload
