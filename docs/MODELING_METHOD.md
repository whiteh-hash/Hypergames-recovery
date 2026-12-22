# Modeling method

1. Download a bbox-clipped OSM XML extract.
2. Convert geographic coordinates to local metric coordinates using an equirectangular projection centered on the bbox.
3. Sample SRTM elevation at a regular grid and create a terrain mesh.
4. Extrude each mapped building footprint. Prefer explicit OSM height or building:levels; use a neutral 6 m fallback when neither exists.
5. Render mapped road centerlines as narrow curves, with major roads visually emphasized by width.
6. Add a sea-level water plane and a neutral material palette. The water plane is a visualization aid; mapped coastline geometry is not used to claim exact shoreline tide state.
7. Export native Blender and glTF assets, plus a camera preview and machine-readable coverage report.

## Coordinate convention

Local X is east, local Y is north, Z is elevation in metres. The origin is the center of the geographic bbox. The scene stores the source bbox and data provenance as custom properties.

## Fidelity policy

Footprint placement and road geometry are sourced from OSM, terrain elevation from SRTM. Roof/facade appearance is schematic. The scene is a verifiable geographic massing model, not a photorealistic digital twin. Improving facade fidelity requires current street-level imagery, survey data or building-specific references with suitable rights.
