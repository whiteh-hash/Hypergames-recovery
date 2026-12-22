# Data sources and geographic control

## Urban extent

Initial bounding box: west -72.2525, south 19.7135, east -72.1631, north 19.7717. This is the Cap-Haïtien city bounding box published by the OpenStreetMap Haiti Mapping Coordination project. It is an operational modeling extent, not a legal municipal boundary.

## OpenStreetMap

The workflow requests the OSM map extract for that exact bbox from Overpass. It parses mapped `building=*` ways, `highway=*` ways and selected mapped water features. OSM is community-mapped and coverage is uneven. The build report records counts, not an unsupported claim of completeness. ODbL attribution applies; attribution is included in scene metadata and this repository.

## Elevation

The pipeline downloads SRTM 1-arc-second tile N19W073 from the AWS terrain-tiles public bucket (NASA/USGS SRTM-derived elevation). The tile is 3601 x 3601 signed big-endian 16-bit samples. Elevation is sampled onto a regular mesh over the city extent. SRTM is a digital surface/terrain product with known voids and resolution limits; it does not represent building-scale ground truth.

## Independent geographic context

- OSM Wiki city bbox: https://wiki.openstreetmap.org/wiki/FR:WikiProject_Haiti/Mapping_Coordination
- Haitian MTPTC document describes Cap-Haïtien's coastal plain and Morne du Cap reaching approximately 718 m: https://www.mtptc.gouv.ht/media/upload/doc/publications/CHUD_PGES_Rehabilitation_%20Route_SOS-Octobre_2023.pdf
- OCHA reference map (CNIGS, OSM and SRTM sources): https://uploads.geobingan.info/attachment/653e45ee9f02487dbb1a8141f3e85389.pdf

## Known gaps

OSM data does not provide complete building facade imagery, roof shapes, floor counts or interiors. This pipeline extrudes mapped footprints using tagged levels/height when present and a clearly marked fallback height otherwise. It does not invent street names or claim every structure is mapped.
