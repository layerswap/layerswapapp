---
"@layerswap/widget": patch
---

Load the widget faster now that the token catalog is about ten times larger. Server-rendered settings are smaller, embeds using the built-in API keys read a CDN-cached catalog instead of three full API lists, and the swap form no longer downloads the source and destination lists again after settings load. The `useSettings` hook now reloads when its API key changes.
