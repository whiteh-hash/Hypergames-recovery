# Cap-Haïtien 3D Reconstruction

A reproducible Blender pipeline that builds a georeferenced 3D reconstruction of Cap-Haïtien, Haiti, from openly licensed geographic data.

## Scope and honesty

This is a data-driven reconstruction, not a claim of photogrammetric or facade-level identity. OpenStreetMap supplies mapped building footprints, roads and mapped water features. SRTM supplies terrain elevation. Unmapped buildings, detailed facades, interiors, current construction and small terrain features cannot be inferred and are not fabricated as surveyed facts.

## Geographic extent

Initial urban-area extent: 19.7135 to 19.7717 N, -72.2525 to -72.1631 W, based on the OpenStreetMap Haiti mapping coordination bounding box. Local origin is centered on the extent; geometry is in metres.

## Pipeline

GitHub Actions installs Blender, downloads OSM and SRTM source data, runs Blender headlessly, validates the resulting scene and exports:
- `cap_haitien.blend`
- `cap_haitien.glb`
- `preview.png`
- source/coverage report

Run manually from Actions or push changes to the pipeline. Outputs are published as workflow artifacts.

## Data and attribution

- OpenStreetMap contributors, ODbL: https://www.openstreetmap.org/copyright
- Haiti mapping coordination / city bbox: https://wiki.openstreetmap.org/wiki/FR:WikiProject_Haiti/Mapping_Coordination
- SRTM elevation (NASA/USGS, 1 arc-second tile): https://elevation-tiles-prod.s3.amazonaws.com/skadi/N19W073.hgt.gz
- Geographic context and terrain references: Haitian government / MTPTC reports cited in project documentation.

## Reproducibility

See [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md), [docs/MODELING_METHOD.md](docs/MODELING_METHOD.md), and [scripts/build_city.py](scripts/build_city.py).
