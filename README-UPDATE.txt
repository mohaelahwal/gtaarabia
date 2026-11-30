GTA ARABIA — MOBILE MAP + VIDEO LIBRARY UPDATE (30 November 2026)

INSTALL — UPDATED FILES ONLY
1. In GitHub Desktop, Pull origin first.
2. Extract this ZIP. Copy its folders/files into the gtaarabia repository root.
   Merge folders and replace matching files. Keep your other files.
3. Commit the changes, then Push origin.
4. Wait for the Publish website workflow to finish successfully.
5. Refresh your website. On phones, reopen the map or clear cached website data
   if the previous map is still displayed.

MOBILE MAP
- Automatically uses the light version at widths up to 800px or on coarse-touch devices.
- 489 real source locations across 105 populated categories, sampled from the desktop data.
- One 109 KB locally hosted WebP overview image and 170 KB compact location dataset.
- No remote tile requests, marker clustering library, or full desktop dataset on mobile.
- Up to 80 visible markers at once; pan/zoom/filter to see other locations.
- Tap a pin for Arabic summary, supplied facts, an optional photo, discovery state and share.
- Photos load only when opening a location. Source photos still require internet.
- Discovery state shares the desktop map's local saved progress.
- Desktop retains the full rich map.

VIDEO LIBRARY
- 10 new creator videos with Arabic titles and locally stored thumbnails.
- New Guides and Tips filter.
- Pinned autoplay stream/preview disabled.
- Previous JyZPpQ2sbiw and ysbqpxsaDb0 stream entries removed.
- Their old source-tree detail pages redirect to the library.
- Existing creator guides/commentary are not official announcements.
- Homepage official-trailer action now uses the actual official trailer, regardless
  of which guide was most recently added.

VALIDATION
71 automated tests passed. Site build passed. SEO checks passed for 545 pages.
Browser checks: full page selects the light map in a 390px iframe viewport;
map rendering, tapping a pin, Arabic search, location details and discovery state;
new video filter and no pinned player. Tested in Chrome, not on a physical iPhone.

This patch is based on repository main commit 97aee46.
