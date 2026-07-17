# Spec — Lagiacrus Hunting Horn (procedural 3D asset)

> **v2 (2026-07-16): superseded by GLB asset.** User supplied
> `lagiacrus_hunting_horn.glb` (Tripo-generated, 60 MB, 1.1M verts / 2M tris) and lifted
> the "no external models" constraint. Pipeline: `gltf-transform optimize` →
> meshopt compression + WebP textures @2048 → `public/asset/lagiacrus_hunting_horn.opt.glb`
> (4.7 MB). Original kept in `assets-src/` (outside `public/` so it doesn't ship in dist).
> Loaded via `GLTFLoader` + three's bundled `MeshoptDecoder`; auto-centered, longest axis
> stood upright, scaled to 4.2 units, fades in on load. Lights, particles, OrbitControls,
> hover boost (cyan point light), idle rotate/float, reduced-motion all unchanged.
> The procedural spec below is retained for reference / fallback.

Replaces the stylized gunmetal horn in `src/three-scene.js`. Target look: reference image
(Lagiacrus-shell hunting horn) — a large blue scaled shell/fin bell hanging below a bone
handle, orange-tipped claws fanning from the bell edges, dark rope wrap on the grip.

Constraint (unchanged from project spec): **procedural Three.js primitives only** — no
.glb/.obj/texture files. Two-tone / organic look approximated with layered meshes and
per-part materials.

## Palette

| Part                | Color     | Material notes                              |
|---------------------|-----------|---------------------------------------------|
| Shell scales (main) | `#3f7f92` | MeshStandard, roughness 0.75, metalness 0.1, faint teal emissive |
| Shell scales (dark) | `#255a6b` | Same, darker back/side plates               |
| Plate edges / spots | `#132c38` | Near-black blue, eye-holes + scale studs    |
| Claw spikes         | `#d96f2e` | Roughness 0.6, slight orange emissive       |
| Bone handle         | `#d6c69a` | Roughness 0.85, metalness 0                 |
| Rope wrap           | `#33415c` | Roughness 0.95                              |
| Bio-glow accent     | `--cyan` `#00E5FF` | MeshBasic transparent — keeps site's bioluminescent hover glow |

## Part list (all THREE primitives, one Group `horn`)

1. **Bell — layered fin shell**, apex pointing down, hangs at group origin:
   - Back plate: `ConeGeometry(1.35, 2.6, 7)` flattened `scale.z ≈ 0.32`, dark scale color, z = −0.18.
   - Main plate: `ConeGeometry(1.1, 2.3, 7)` flattened, main scale color, front.
   - Two side plates: `ConeGeometry(0.7, 1.6, 6)` flattened, dark color, offset x ≈ ±0.55, tilted z ≈ ∓0.4.
   - All plates rotated `x = π` so the apex points down.
2. **Scale studs**: ~10 small flattened `IcosahedronGeometry(0.09)` scattered on the main
   plate front (z just proud of surface), plate-edge color.
3. **Eye spots**: 2 spheres `SphereGeometry(0.07)` near the bell top, near-black.
4. **Claw spikes**: 7 `ConeGeometry(0.13, 0.85, 8)` fanned around the lower bell rim,
   pointing outward-down (rotation.z follows fan angle), orange; plus 2 shorter upper
   side spikes. Tips may poke past plate edges — intended, matches reference.
5. **Handle — bone**: `CylinderGeometry(0.07, 0.11, 2.5, 10)`, bone color, rising from the
   bell top, group-level tilt gives the reference's diagonal. Top finial: small
   `ConeGeometry(0.09, 0.35, 8)` bone blade tip.
6. **Rope wrap**: 4 `TorusGeometry(0.105, 0.028, 8, 18)` rings around the upper-mid handle,
   wrap color. Guard where handle meets bell: `CylinderGeometry(0.2, 0.26, 0.18, 8)` wrap color.
7. **Bio-glow accent** (site theme, not in reference): thin `TorusGeometry(0.24, 0.02)` cyan
   MeshBasic ring at the bell/handle joint — this is the mesh the existing hover-glow
   boost (`glowMat.opacity`) drives.

## Unchanged behavior

- Lights (cool directional + cyan point + dim ambient), 80 orbiting spark particles,
  OrbitControls drag, idle Y auto-rotation + sine float, hover → glow/particle boost,
  `prefers-reduced-motion` handling, resize. Whole group tilted `rotation.z ≈ −0.15`.

## Acceptance criteria

- [ ] Silhouette reads as reference: big shell fan below, thin handle above-right.
- [ ] Bell is blue-teal with visible darker layering; spikes clearly orange.
- [ ] Handle clearly bone-colored with dark wrap rings.
- [ ] No external assets loaded (network tab: no .glb/.png model requests).
- [ ] No console errors; hover still boosts glow; drag still rotates.
- [ ] `npm run build` passes.
