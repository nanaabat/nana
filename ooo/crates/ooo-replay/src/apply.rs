use ooo_types::{
    Configuration, GeometryDelta, MaterialDelta, RecordDeltas, RelationDelta, SpatialDelta,
    SpatialEntity, Transform,
};
use ooo_types::{GeometrySource, GeometricClass};

pub fn apply_deltas(config: &mut Configuration, deltas: &RecordDeltas) {
    if let Some(geometry) = &deltas.geometry {
        apply_geometry(config, geometry);
    }
    if let Some(material) = &deltas.material {
        apply_material(config, material);
    }
    if let Some(spatial) = &deltas.spatial {
        apply_spatial(config, spatial);
    }
    if let Some(relation) = &deltas.relation {
        apply_relation(config, relation);
    }
}

fn apply_geometry(config: &mut Configuration, delta: &GeometryDelta) {
    for created in &delta.created {
        let geometry = created.geometry.as_ref().map(|r| GeometrySource::Buffer {
            r#ref: r.clone(),
        });
        config.upsert_entity(SpatialEntity {
            node_id: created.node_id.clone(),
            kind: created.kind.clone(),
            class: created.class,
            descriptor: created.descriptor.clone(),
            geometry,
            appearance: Default::default(),
            transform: Transform::identity(),
            attributes: Default::default(),
            native_refs: Default::default(),
            removed: false,
        });
    }
    for node_id in &delta.removed {
        if let Some(entity) = config.get_entity_mut(node_id) {
            entity.removed = true;
        }
    }
    for modified in &delta.modified {
        if let Some(entity) = config.get_entity_mut(&modified.node_id) {
            entity.geometry = Some(GeometrySource::Buffer {
                r#ref: modified.new_ref.clone(),
            });
            if let Some(desc) = &modified.descriptor_after {
                entity.descriptor = Some(desc.clone());
            }
        }
    }
}

fn apply_material(config: &mut Configuration, delta: &MaterialDelta) {
    for change in &delta.modified {
        let entity = ensure_entity(config, &change.node_id);
        entity
            .appearance
            .properties
            .insert(change.property.clone(), change.new_value.clone());
    }
}

fn apply_spatial(config: &mut Configuration, delta: &SpatialDelta) {
    for mv in &delta.moved {
        let entity = ensure_entity(config, &mv.node_id);
        entity.transform = mv.new_transform.clone();
    }
}

fn apply_relation(config: &mut Configuration, delta: &RelationDelta) {
    for added in &delta.added {
        config.relations.retain(|r| r.id != added.id);
        config.relations.push(added.clone());
    }
    for removed_id in &delta.removed {
        config.relations.retain(|r| &r.id != removed_id);
    }
    for modified in &delta.modified {
        if let Some(rel) = config.relations.iter_mut().find(|r| r.id == modified.relation_id) {
            rel.params
                .insert(modified.field.clone(), modified.new_value.clone());
        }
    }
}

fn ensure_entity<'a>(config: &'a mut Configuration, node_id: &str) -> &'a mut SpatialEntity {
    if config.get_entity_mut(node_id).is_none() {
        config.upsert_entity(SpatialEntity {
            node_id: node_id.to_string(),
            kind: "Unknown".to_string(),
            class: GeometricClass::Solid,
            descriptor: None,
            geometry: None,
            appearance: Default::default(),
            transform: Transform::identity(),
            attributes: Default::default(),
            native_refs: Default::default(),
            removed: false,
        });
    }
    config.get_entity_mut(node_id).expect("entity just inserted")
}
