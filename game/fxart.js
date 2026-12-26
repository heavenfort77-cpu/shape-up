// FXART: attack shapes painted in Pigment Studio (leo 2026-12-26). Pictures are made ahead (fixes/fx-art/tools), loaded when a fight is picked,
// and only drawn with drawImage. Each call returns true when it drew, false when the picture is not there (the flat shape in index.html then draws).
(function (root) {
  'use strict';
  const FXART_CONFIG = {
    // master switch
    ON: true,
    // most game frames a landed set-down attack keeps its picture (its own live frames when they are fewer)
    KEEP: 12,
    // game frames each painted picture stays on screen
    HOLD: 7,
    // phones (small sprites) use the half-size pictures below this window width in px
    SMALL_BELOW: 900,
    // folder of the pictures
    DIR: 'fx/',
    // Great Wave: pictures in the loop, files (desktop, phone), picture size, px per game unit, foot centre x and floor y in the picture (desktop px),
    // the foam strip at the foot (last file in each list, FH px high, its top FY px down the picture), the sim size at which a picture px is 1 / U game units (120.6 draws the wave 116 units tall at size 56), the shot's full size and height over the floor in game units (same as sim.js sup.size and sup.y: change both together; leo 2026-12-26: supers take less space)
    WAVE: { FILES: ['wave_super0_bb33960e.webp', 'wave_super1_d9263a65.webp', 'wave_super2_6effa8ab.webp', 'wave_super3_7308b3fc.webp', 'wave_superfoot_0856457d.webp'], SMALL: ['wave_super0s_34717e73.webp', 'wave_super1s_dc4843d6.webp', 'wave_super2s_6980a4af.webp', 'wave_super3s_bfb9e90b.webp', 'wave_superfoots_0492f28f.webp'], W: 1024, H: 832, U: 2.8, OX: 488, OY: 776, FY: 672, FH: 160, PAINTED: 120.6, SIZE: 56, Y: 56 },
    // the painted warning is a sketch in thin lines: how solid it is drawn
    TELL_ALPHA: 0.95,
    // turns per game frame (radians) of the round pictures; the others stand still
    SPIN: { swirl_disc: 0.2, swirl_ring: 0.12, constellation_ring: 0.09, constellation_orb: 0.05, constellation_return: 0.2 },
    // walls in front of the fighter: middle of the wall in front of the body, width, height as a share of the defence radius
    WALL: { grid: [56, 44, 1.5], wave: [44, 66, 1.6], howl: [36, 60, 1.4] },
    // Gilda's tile screen: [width, height] behind her body on her defence, and in front of her on a grab
    SCREEN: [92, 122], GRAB: [56, 110],
    // sim move number of the defence (S.MV.DEFENCE)
    DEFENCE: 3,
    // new moves with their own picture: painter -> sim move number (S.MV: 12 special2, 13 rise2, 14 back2, 15 super1, 16 super3) -> picture name
    MOVES: { swirl: { 12: 'swirl_moon', 13: 'swirl_cypress', 14: 'swirl_away', 15: 'swirl_crescent', 16: 'swirl_night' }, grid: { 12: 'grid_line', 13: 'grid_yellow', 14: 'grid_block', 15: 'grid_panels', 16: 'grid_full' }, constellation: { 12: 'constellation_return', 13: 'constellation_acute', 14: 'constellation_falling', 15: 'constellation_tangent', 16: 'constellation_origin' }, mosaic: { 12: 'mosaic_march', 13: 'mosaic_snatch', 14: 'mosaic_leaf', 15: 'mosaic_fall', 16: 'mosaic_age' }, wave: { 12: 'wave_breaker', 13: 'wave_burst', 14: 'wave_rip', 15: 'wave_twin', 16: 'wave_mountain' }, howl: { 12: 'howl_rail', 13: 'howl_rings', 14: 'howl_echo', 15: 'howl_silent', 16: 'howl_sky' }, dot: { 12: 'dot_step', 13: 'dot_drop', 14: 'dot_decoy', 15: 'dot_spray', 16: 'dot_every' } },
    // sheets per painter: [desktop files, phone files] (written by tools/finish_attacks.py)
    // SHEETS
    SHEETS: {'swirl':[['swirl_sheet0_7cafe779.webp','swirl_sheet1_49da4ee2.webp','swirl_sheet2_f57ff22c.webp'],['swirl_sheet0s_fd6be044.webp','swirl_sheet1s_4113ed93.webp','swirl_sheet2s_dba55d0c.webp']],'grid':[['grid_sheet0_ac8014b6.webp','grid_sheet1_6690a7d8.webp'],['grid_sheet0s_3f7e0bf9.webp','grid_sheet1s_6ee83f5c.webp']],'constellation':[['constellation_sheet0_413cca6f.webp','constellation_sheet1_c12ce6bc.webp'],['constellation_sheet0s_08aa4610.webp','constellation_sheet1s_c632104a.webp']],'mosaic':[['mosaic_sheet0_be760505.webp','mosaic_sheet1_9a01041f.webp'],['mosaic_sheet0s_c8b075f3.webp','mosaic_sheet1s_0a30e891.webp']],'wave':[['wave_sheet0_8ef6dc67.webp','wave_sheet1_ae4d3a67.webp','wave_sheet2_368bedd9.webp'],['wave_sheet0s_b478ccd3.webp','wave_sheet1s_f3a787df.webp','wave_sheet2s_51181695.webp']],'howl':[['howl_sheet0_057cf38a.webp','howl_sheet1_242101b5.webp','howl_sheet2_05ca4d97.webp'],['howl_sheet0s_5ade3f95.webp','howl_sheet1s_5bb9a5a6.webp','howl_sheet2s_27172511.webp']],'dot':[['dot_sheet0_31982ed3.webp','dot_sheet1_eacaa172.webp'],['dot_sheet0s_b654bf9d.webp','dot_sheet1s_115ab11b.webp']]},
    // every picture: painted for a hit shape of w x h game units; p = painted 1, painted 2, warning: sheet, x, y, w, h in the sheet (desktop px), then left, top, width, height in game units from the middle (same tool)
    // PIC
    PIC: {'swirl_strip':{'w':78,'h':28,'p':[[0,292,709,288,109,-38.88,-15.25,79.12,30.0],[0,0,709,288,111,-38.88,-15.38,79.25,30.38],[0,584,709,158,55,-35.75,-12.38,72.38,25.12]]},'swirl_disc':{'w':60,'h':60,'p':[[0,477,460,224,220,-30.75,-31.0,61.5,60.38],[0,249,460,224,221,-30.88,-31.5,61.62,60.75],[0,705,460,135,135,-30.88,-30.75,61.75,61.62]]},'swirl_ring':{'w':120,'h':120,'p':[[0,458,0,456,454,-62.67,-62.5,125.17,124.83],[0,0,0,454,456,-62.33,-62.5,124.83,125.17],[0,0,460,245,245,-56.17,-56.0,112.17,112.17]]},'swirl_away':{'w':160,'h':44,'p':[[2,402,693,537,154,-91.85,-24.63,161.85,46.48],[2,489,427,534,161,-91.85,-26.67,160.93,48.52],[2,99,856,278,82,-70.56,-20.93,139.44,41.3]]},'swirl_crescent':{'w':130,'h':130,'p':[[1,0,0,465,497,-65.0,-74.5,140.17,149.83],[1,0,501,461,484,-64.83,-70.83,138.83,145.83],[2,740,0,265,276,-63.67,-69.17,132.83,138.33]]},'swirl_cypress':{'w':92,'h':92,'p':[[2,0,0,369,423,-54.46,-57.23,111.08,127.54],[2,373,0,363,423,-55.54,-57.23,109.38,127.54],[2,266,427,219,253,-54.0,-56.92,110.15,126.77]]},'swirl_moon':{'w':48,'h':48,'p':[[2,0,693,197,159,-35.56,-24.0,59.44,47.78],[2,201,693,197,159,-35.56,-23.89,59.22,47.89],[2,0,856,95,95,-23.67,-23.78,47.44,47.56]]},'swirl_night':{'w':130,'h':130,'p':[[1,469,0,438,488,-66.17,-73.5,131.83,147.0],[1,465,501,470,473,-70.83,-71.17,141.67,142.33],[2,0,427,262,262,-65.67,-65.83,131.5,131.67]]},'grid_strip':{'w':78,'h':28,'p':[[0,0,859,225,86,-40.75,-15.5,81.38,31.25],[0,229,859,225,86,-40.75,-15.5,81.38,31.25],[0,377,949,132,49,-40.12,-14.75,80.0,29.62]]},'grid_bar':{'w':132,'h':18,'p':[[0,458,859,373,58,-67.57,-10.43,135.14,21.14],[0,0,949,373,58,-67.57,-10.43,135.14,21.14],[0,513,949,221,32,-66.86,-9.71,133.57,19.43]]},'grid_square':{'w':100,'h':100,'p':[[0,0,567,288,288,-52.17,-52.0,104.33,104.33],[0,292,567,288,288,-52.17,-52.0,104.33,104.33],[0,665,567,170,169,-51.17,-51.0,102.5,102.0]]},'grid_tall':{'w':60,'h':200,'p':[[0,0,0,177,563,-32.17,-101.96,64.13,204.13],[0,181,0,177,563,-32.17,-101.96,64.13,204.13],[0,362,0,103,334,-31.09,-100.87,62.17,201.96]]},'grid_wall':{'w':44,'h':110,'p':[[0,469,0,133,315,-24.14,-56.86,48.14,114.0],[0,606,0,133,315,-24.14,-56.86,48.14,114.0],[0,584,567,77,185,-23.29,-56.0,46.57,112.0]]},'grid_line':{'w':132,'h':18,'p':[[1,222,831,419,61,-73.14,-10.43,147.43,21.43],[1,0,947,419,61,-73.14,-10.43,147.43,21.43],[1,423,947,241,33,-69.71,-9.71,141.43,19.43]]},'grid_yellow':{'w':70,'h':70,'p':[[1,0,390,234,233,-41.25,-40.62,82.5,82.0],[1,758,0,240,238,-42.25,-41.5,84.5,83.88],[1,762,627,135,135,-39.75,-39.75,79.5,79.5]]},'grid_block':{'w':70,'h':70,'p':[[1,456,390,202,201,-35.5,-35.25,71.0,70.88],[1,662,390,202,201,-35.5,-35.25,71.0,70.88],[1,901,627,114,114,-33.38,-33.25,66.62,66.62]]},'grid_panels':{'w':132,'h':70,'p':[[1,0,627,377,200,-66.32,-35.0,132.65,70.44],[1,381,627,377,200,-66.32,-35.0,132.65,70.44],[1,0,831,218,112,-63.82,-32.79,127.65,65.59]]},'grid_full':{'w':132,'h':136,'p':[[1,0,0,375,386,-66.06,-67.73,131.97,135.91],[1,379,0,375,386,-66.06,-67.73,131.97,135.91],[1,238,390,214,221,-62.88,-64.85,125.61,129.7]]},'constellation_strip':{'w':78,'h':28,'p':[[0,698,720,309,114,-49.62,-18.5,100.25,37.0],[0,0,890,309,114,-49.62,-18.5,100.25,37.0],[0,464,890,161,54,-47.5,-14.62,87.12,29.25]]},'constellation_tri':{'w':54,'h':54,'p':[[0,198,720,246,149,-52.12,-24.12,79.75,48.25],[0,448,720,246,149,-52.12,-24.12,79.75,48.25],[0,313,890,147,90,-51.62,-24.38,79.5,48.75]]},'constellation_orb':{'w':90,'h':90,'p':[[0,0,418,330,298,-53.57,-51.0,107.14,96.71],[0,334,418,330,297,-53.57,-50.71,107.14,96.43],[0,0,720,194,166,-52.57,-44.86,105.14,89.71]]},'constellation_ring':{'w':120,'h':120,'p':[[0,0,0,469,414,-77.64,-67.27,152.36,134.55],[0,473,0,469,414,-77.64,-67.27,152.36,134.55],[0,668,418,280,249,-77.82,-67.45,151.64,134.91]]},'constellation_return':{'w':44,'h':44,'p':[[1,110,719,120,113,-22.18,-22.09,47.45,44.82],[1,234,719,120,113,-22.18,-22.09,47.45,44.82],[1,373,842,66,67,-21.73,-21.82,43.64,44.36]]},'constellation_acute':{'w':70,'h':138,'p':[[1,0,0,181,380,-35.94,-75.78,71.88,150.62],[1,185,0,181,380,-35.94,-75.78,71.88,150.62],[1,338,384,99,227,-35.94,-75.62,65.78,150.31]]},'constellation_falling':{'w':68,'h':68,'p':[[1,622,384,177,206,-35.11,-43.44,70.22,81.56],[1,441,384,177,207,-35.11,-44.0,70.22,82.11],[1,0,719,106,119,-34.89,-40.78,69.78,78.67]]},'constellation_tangent':{'w':132,'h':22,'p':[[1,358,719,369,88,-72.12,-17.88,146.36,34.85],[1,0,842,369,88,-72.12,-17.88,146.36,34.85],[1,443,842,214,51,-68.94,-16.82,141.82,33.79]]},'constellation_origin':{'w':130,'h':130,'p':[[1,370,0,334,331,-66.82,-65.61,132.42,131.21],[1,0,384,334,331,-66.82,-65.61,132.42,131.21],[1,803,384,197,197,-65.15,-65.15,130.3,130.3]]},'mosaic_strip':{'w':78,'h':28,'p':[[0,0,705,289,106,-39.5,-14.5,79.38,29.0],[0,293,705,289,106,-39.5,-14.5,79.38,29.0],[0,586,705,174,65,-39.88,-14.88,79.75,29.75]]},'mosaic_disc':{'w':60,'h':60,'p':[[0,691,0,223,220,-30.11,-30.11,61.22,60.33],[0,0,481,222,220,-30.11,-30.11,61.11,60.33],[0,640,481,135,135,-30.78,-30.78,61.67,61.67]]},'mosaic_block':{'w':54,'h':54,'p':[[0,226,481,203,200,-27.56,-27.44,55.67,54.89],[0,433,481,203,200,-27.56,-27.44,55.67,54.89],[0,779,481,122,122,-27.89,-27.89,55.78,55.78]]},'mosaic_tall':{'w':70,'h':130,'p':[[0,0,0,261,477,-35.5,-65.5,71.83,131.0],[0,265,0,261,477,-35.5,-65.5,71.83,131.0],[0,530,0,157,288,-35.83,-65.83,71.67,131.67]]},'mosaic_march':{'w':60,'h':90,'p':[[1,0,705,174,252,-33.38,-49.62,66.88,96.75],[1,178,705,175,250,-34.5,-49.25,67.5,96.25],[1,915,705,99,143,-32.38,-45.88,63.25,91.75]]},'mosaic_snatch':{'w':120,'h':120,'p':[[1,349,356,317,317,-60.86,-61.0,121.86,122.0],[1,670,356,317,317,-60.86,-61.0,121.86,122.0],[1,728,705,183,184,-58.71,-58.86,117.57,117.71]]},'mosaic_leaf':{'w':90,'h':14,'p':[[1,0,961,240,39,-45.38,-7.75,92.25,14.88],[1,244,961,240,39,-45.38,-7.88,92.25,15.0],[1,488,961,146,19,-45.75,-4.62,93.38,12.38]]},'mosaic_fall':{'w':100,'h':130,'p':[[1,356,0,299,347,-53.77,-66.89,114.92,133.61],[1,659,0,300,347,-53.93,-66.72,115.41,133.44],[1,567,705,157,205,-47.87,-65.74,100.82,131.64]]},'mosaic_age':{'w':132,'h':132,'p':[[1,0,0,352,352,-67.61,-67.61,135.22,135.22],[1,0,356,345,345,-66.42,-66.42,132.84,132.84],[1,357,705,206,206,-65.97,-65.97,131.94,131.94]]},'wave_strip':{'w':80,'h':28,'p':[[0,672,441,323,132,-39.88,-17.75,88.75,36.25],[0,0,818,321,127,-39.88,-17.75,88.25,35.0],[0,325,818,163,49,-34.75,-11.62,74.5,22.38]]},'wave_curl':{'w':90,'h':90,'p':[[0,0,441,359,373,-45.43,-53.43,98.57,102.57],[0,548,0,357,375,-45.43,-53.43,98.14,103.14],[0,491,441,177,172,-39.86,-41.0,80.86,78.57]]},'wave_wall':{'w':60,'h':110,'p':[[0,273,0,271,434,-34.92,-63.23,74.46,119.23],[0,0,0,269,437,-34.92,-64.15,73.85,120.15],[0,363,441,124,242,-28.92,-54.92,56.92,110.77]]},'wave_breaker':{'w':76,'h':90,'p':[[2,704,0,289,322,-41.86,-54.86,91.43,102.0],[2,412,0,288,323,-42.14,-54.86,91.0,102.14],[2,627,399,155,170,-43.0,-44.0,81.71,89.71]]},'wave_burst':{'w':70,'h':138,'p':[[1,0,0,277,505,-43.52,-86.67,87.59,159.81],[1,281,0,258,505,-41.3,-86.67,81.67,159.81],[2,0,399,132,259,-35.74,-66.85,69.63,136.48]]},'wave_mountain':{'w':132,'h':136,'p':[[1,543,0,465,445,-74.31,-70.86,147.24,140.69],[1,0,509,475,439,-74.31,-69.14,150.34,138.97],[2,136,399,254,256,-67.07,-66.03,133.97,135.0]]},'wave_rip':{'w':132,'h':40,'p':[[2,0,662,452,161,-67.67,-25.5,143.0,51.0],[2,456,662,452,161,-67.67,-25.5,143.0,51.0],[2,0,827,267,68,-66.83,-17.83,140.67,35.67]]},'wave_twin':{'w':110,'h':120,'p':[[2,0,0,408,395,-63.33,-63.67,129.17,125.0],[1,479,509,408,411,-63.33,-68.67,129.17,130.0],[2,394,399,229,233,-61.67,-61.83,121.0,122.67]]},'howl_strip':{'w':78,'h':28,'p':[[0,136,748,240,110,-38.12,-16.75,78.0,35.62],[0,517,748,241,109,-38.38,-16.62,78.25,35.38],[0,837,748,147,49,-39.75,-13.75,79.5,26.38]]},'howl_ripple':{'w':40,'h':40,'p':[[0,774,433,126,132,-21.0,-21.92,40.75,42.75],[0,0,748,132,127,-20.92,-20.25,42.83,41.08],[0,762,748,71,74,-20.75,-20.08,38.5,39.83]]},'howl_storm':{'w':160,'h':135,'p':[[0,503,0,508,421,-82.4,-66.0,165.0,136.8],[0,0,0,499,429,-83.6,-69.6,162.0,139.4],[0,478,433,292,243,-79.0,-63.6,158.2,131.6]]},'howl_wall':{'w':64,'h':100,'p':[[0,0,433,235,311,-38.0,-50.29,76.14,100.86],[0,239,433,235,310,-38.0,-50.43,76.14,100.71],[0,380,748,133,110,-35.86,-36.86,71.71,59.71]]},'howl_echo':{'w':132,'h':132,'p':[[1,0,468,410,410,-63.55,-65.16,129.84,129.68],[1,414,468,411,410,-65.0,-63.39,130.0,129.68],[2,275,410,239,240,-60.97,-63.39,125.81,126.61]]},'howl_rail':{'w':110,'h':30,'p':[[2,0,676,411,121,-64.14,-18.86,130.14,38.29],[2,415,676,411,121,-64.14,-18.86,130.14,38.29],[2,0,801,242,60,-61.86,-15.86,127.71,31.71]]},'howl_rings':{'w':66,'h':120,'p':[[1,488,0,224,419,-36.43,-66.29,71.0,132.71],[2,0,0,223,406,-36.71,-63.86,70.71,128.57],[2,140,410,131,247,-36.14,-64.86,69.29,130.29]]},'howl_silent':{'w':132,'h':132,'p':[[2,227,0,396,374,-62.58,-59.19,125.16,118.39],[2,627,0,391,374,-61.94,-59.19,123.87,118.39],[2,518,410,228,220,-60.16,-58.06,120.32,116.13]]},'howl_sky':{'w':66,'h':136,'p':[[1,243,0,241,463,-34.38,-77.19,76.41,146.56],[1,0,0,239,464,-33.75,-77.19,75.78,146.72],[2,0,410,136,262,-33.91,-69.06,71.88,138.12]]},'dot_strip':{'w':78,'h':28,'p':[[0,0,844,209,84,-40.12,-16.25,80.5,32.5],[0,793,621,208,85,-40.12,-16.25,79.88,32.75],[0,535,844,115,47,-36.75,-16.12,73.75,30.25]]},'dot_cloud':{'w':146,'h':110,'p':[[0,398,323,394,288,-76.0,-54.73,151.45,110.91],[0,0,323,394,294,-75.64,-54.55,151.45,113.09],[0,421,621,234,160,-74.36,-49.64,150.0,102.36]]},'dot_field':{'w':120,'h':18,'p':[[0,654,844,317,46,-60.86,-8.71,121.86,17.57],[0,213,844,318,50,-61.14,-8.71,122.43,19.29],[0,0,932,182,18,-57.86,-5.29,116.71,11.86]]},'dot_dome':{'w':80,'h':80,'p':[[0,796,323,224,220,-43.0,-42.12,86.0,84.5],[0,0,621,221,219,-42.62,-42.12,84.88,84.25],[0,659,621,130,132,-41.5,-42.62,83.38,84.38]]},'dot_ring':{'w':120,'h':120,'p':[[0,326,0,322,318,-61.5,-62.0,123.67,122.17],[0,0,0,322,319,-61.83,-62.5,123.67,122.83],[0,225,621,192,175,-61.67,-55.5,122.83,112.0]]},'dot_step':{'w':160,'h':44,'p':[[1,0,809,388,117,-79.29,-24.11,158.93,48.04],[1,392,809,384,113,-77.86,-22.86,157.5,46.43],[1,0,930,227,70,-79.46,-23.93,155.36,47.68]]},'dot_drop':{'w':70,'h':70,'p':[[1,815,344,205,208,-43.25,-42.62,83.88,85.25],[1,0,598,207,207,-43.0,-43.12,84.88,84.75],[1,780,809,103,104,-35.25,-35.38,70.62,70.75]]},'dot_decoy':{'w':88,'h':88,'p':[[1,317,344,244,246,-50.75,-50.38,100.12,100.75],[1,565,344,246,246,-50.75,-50.62,100.62,100.75],[1,593,598,129,131,-44.12,-45.12,88.25,89.25]]},'dot_spray':{'w':120,'h':100,'p':[[1,696,0,314,253,-62.29,-52.14,128.57,103.71],[1,0,344,313,250,-62.29,-51.57,128.29,102.57],[1,409,598,180,150,-61.57,-51.29,122.86,102.71]]},'dot_every':{'w':132,'h':136,'p':[[1,0,0,343,340,-67.54,-70.15,140.77,139.38],[1,347,0,345,337,-68.15,-69.38,141.38,138.0],[1,211,598,194,200,-66.15,-68.15,132.31,136.31]]}},
  };
  const CF = FXART_CONFIG, W = CF.WAVE, P = CF.PIC, LOOP = 4;
  // one slot per painter: pictures in hand (sheets first, then the Great Wave's), how many are decoded, how many are needed, 1 or 0.5 for the phone files
  const ART = { swirl: slot(), grid: slot(), constellation: slot(), mosaic: slot(), wave: slot(), howl: slot(), dot: slot() }, IDS = Object.keys(ART);
  function slot() { return { on: false, im: [], n: 0, need: 0, half: 1, super0: 0 }; }
  function load(A, name, k, warm, again) {
    const im = new Image(), L = A.im;
    im.onload = () => { const ok = () => { if (A.im !== L) return; L[k] = im; A.n++; if (warm) warm(im); }; im.decode().then(ok, ok); };
    im.onerror = () => { if (A.im !== L) return; if (again) load(A, name, k, warm, false); else { A.on = false; A.need = 0; } };
    im.src = CF.DIR + name;
  }
  // called when a fight is picked: loads the two painters' pictures, lets go of the others'
  function want(a, b, warm) {
    const small = innerWidth < CF.SMALL_BELOW ? 1 : 0;
    for (const id of IDS) {
      const A = ART[id], need = CF.ON && (id === a || id === b), S = CF.SHEETS[id];
      if (need && !A.on && S) {
        const L = S[small].concat(id === 'wave' ? (small ? W.SMALL : W.FILES) : []);
        A.on = true; A.im = []; A.n = 0; A.need = L.length; A.half = small ? 0.5 : 1; A.super0 = S[small].length;
        for (let k = 0; k < L.length; k++) load(A, L[k], k, warm, true);
      } else if (!need && A.im.length + A.need) { A.on = false; A.im = []; A.n = 0; A.need = 0; }
    }
  }
  function has(A) { return A !== undefined && A.need > 0 && A.n === A.need; }
  function ready() { for (let i = 0; i < IDS.length; i++) { const A = ART[IDS[i]]; if (A.on && A.n < A.need) return false; } return true; }
  // the wave runs along the floor. flying = whole picture; wind-up = the crest climbs out of the floor behind its foam as size grows to full
  function greatWave(cx, x, y, s, f, on, t) {
    const A = ART.wave, half = A.half, im = A.im[A.super0 + Math.floor(t / CF.HOLD) % LOOP], up = on ? 1 : Math.min(1, s / W.SIZE), k = W.SIZE / (W.PAINTED * W.U), floor = y + W.Y, w = W.W * k;
    cx.scale(f, 1); const x0 = f * x - W.OX * k;
    if (up >= 1) cx.drawImage(im, x0, floor - W.OY * k, w, W.H * k);
    else {
      const h = W.OY * up;
      cx.drawImage(im, 0, 0, W.W * half, h * half, x0, floor - h * k, w, h * k);
      cx.drawImage(A.im[A.super0 + LOOP], x0, floor - (W.OY - W.FY) * k, w, W.FH * k);
    }
    cx.scale(f, 1); return true;
  }
  // one picture over a hit shape: middle (x, y), size w x h, facing f; on = painted, else the warning sketch; spin = turned by this angle
  function put(cx, A, e, x, y, w, h, f, on, t, spin, solid) {
    const p = e.p[on ? Math.floor(t / CF.HOLD) & 1 : 2], q = A.half, sx = w / e.w * f, sy = h / e.h, al = cx.globalAlpha;
    cx.globalAlpha = on ? solid : CF.TELL_ALPHA;
    cx.translate(x, y); if (spin) cx.rotate(spin); cx.scale(sx, sy);
    cx.drawImage(A.im[p[0]], p[1] * q, p[2] * q, p[3] * q, p[4] * q, p[5], p[6], p[7], p[8]);
    cx.scale(1 / sx, 1 / sy); if (spin) cx.rotate(-spin); cx.translate(-x, -y);
    cx.globalAlpha = al; return true;
  }
  function disc(cx, A, e, rate, x, y, r, f, on, t) { return put(cx, A, e, x, y, 2 * r, 2 * r, f, on, t, rate * t * f, 1); }
  function flat(cx, A, e, x, y, hw, hh, f, on, t) { return put(cx, A, e, x, y, 2 * hw, 2 * hh, f, on, t, 0, 1); }
  // melee: the same middle and half sizes as the hit shape; circ = round hit shape
  function box(cx, id, x, y, hw, hh, circ, f, on, t) {
    const A = ART[id]; if (!has(A)) return false;
    const own = CF.MOVES[id][FXART.mv]; if (own && P[own]) return named(cx, id, own, x, y, circ ? Math.min(hw, hh) : hw, circ ? Math.min(hw, hh) : hh, f, on, t);
    const r = Math.min(hw, hh), S = CF.SPIN, a = hw / hh;
    switch (id) {
      case 'swirl': return circ ? disc(cx, A, P.swirl_disc, S.swirl_disc, x, y, r, f, on, t) : flat(cx, A, P.swirl_strip, x, y, hw, hh, f, on, t);
      case 'grid': return flat(cx, A, a > 6 ? P.grid_bar : a > 1.6 ? P.grid_strip : a > 0.6 ? P.grid_square : P.grid_tall, x, y, hw, hh, f, on, t);
      case 'constellation': return circ ? disc(cx, A, P.constellation_orb, S.constellation_orb, x, y, r, f, on, t) : flat(cx, A, P.constellation_strip, x, y, hw, hh, f, on, t);
      case 'mosaic': return flat(cx, A, a > 1.6 ? P.mosaic_strip : a > 0.75 ? P.mosaic_block : P.mosaic_tall, x, y, hw, hh, f, on, t);
      case 'wave': return circ ? disc(cx, A, P.wave_curl, 0, x, y, r, f, on, t) : flat(cx, A, P.wave_strip, x, y, hw, hh, f, on, t);
      case 'howl': return flat(cx, A, a > 1.7 ? P.howl_strip : P.howl_storm, x, y, hw, hh, f, on, t);
      default: return circ ? disc(cx, A, P.dot_dome, 0, x, y, r, f, on, t) : flat(cx, A, a > 5 ? P.dot_field : a > 1.9 ? P.dot_strip : P.dot_cloud, x, y, hw, hh, f, on, t);
    }
  }
  // shots in flight and their warnings, size s as the sim uses it
  function proj(cx, id, shape, x, y, s, f, on, t) {
    const A = ART[id]; if (!has(A) || s <= 0) return false;
    const own = CF.MOVES[id][FXART.mv], sq = shape === 'rect' ? s / 2 : s; if (own && P[own]) return named(cx, id, own, x, shape === 'rect' ? y - sq : shape === 'field' ? y - 8 : y, sq, shape === 'field' ? 8 : sq, f, on, t);
    const S = CF.SPIN;
    switch (id) {
      case 'swirl': return disc(cx, A, P.swirl_disc, S.swirl_disc, x, y, s, f, on, t);
      case 'grid': return flat(cx, A, P.grid_square, x, y - s / 2, s / 2, s / 2, f, on, t);
      case 'constellation': return shape === 'tri' ? flat(cx, A, P.constellation_tri, x, y, s, s, f, on, t) : disc(cx, A, P.constellation_orb, S.constellation_orb, x, y, s, f, on, t);
      case 'mosaic': return disc(cx, A, P.mosaic_disc, 0, x, y, s, f, on, t);
      case 'wave': return shape === 'circle' && (!on || s > W.SIZE * 0.6) && greatWave(cx, x, y, s, f, on, t);
      case 'howl': return flat(cx, A, P.howl_ripple, x, y - s / 2, s / 2, s / 2, f, on, t);
      default: return shape === 'field' && flat(cx, A, P.dot_field, x, y - 8, s, 8, f, on, t);
    }
  }
  // set-down shots with a fuse (Orbit Mine, Convergence, Composition): on = the fuse has run out
  function mine(cx, id, shape, x, y, s, on, t) { return (id === 'constellation' || id === 'grid') && proj(cx, id, shape, x, y, s, 1, on, t); }
  // is a shot on screen? A set-down shot is spent the moment it lands; its picture stays for the rest of its live frames (hit freeze included), else a super's painting would show for one frame.
  // i = its place in the pool, t = g.frame, st = the rival's state. It stays only when it went off (p.fuse 0, p.life >= 0) and landed: the rival is in hit or block stun, down or out on the first frame without it (S.ST 2, 3, 4, 7); cut, washed or clashed shots are gone at once
  const SEEN = new Int32Array(64), END = new Int32Array(64), LANDED = new Int8Array(64), BORN = new Int32Array(64).fill(-1);
  function shown(p, i, t, st) {
    if (p.on) { SEEN[i] = t; BORN[i] = p.born; LANDED[i] = 0; return true; }
    // set down right on the rival it lands in the step it was made, before any drawing
    if (p.born !== BORN[i]) { BORN[i] = p.born; SEEN[i] = t; LANDED[i] = t - p.born < 4 ? 0 : -1; }
    // a new round starts the clock again: forget the last one's shots
    if (t < SEEN[i]) LANDED[i] = -1;
    if (!LANDED[i]) { LANDED[i] = p.life >= 0 && p.fuse === 0 && ((st >= 2 && st <= 4) || st === 7) ? 1 : -1; END[i] = t + Math.min(CF.KEEP, p.life + 1); }
    return LANDED[i] === 1 && t < END[i];
  }
  // defence, grab and counter: middle (x, y), radius r
  function defence(cx, id, kind, x, y, r, f, on, t) {
    const A = ART[id]; if (!has(A) || r <= 0) return false;
    // a set-down shot comes through here too: it is drawn as its own hit shape, never as the defence
    const guard = !FXART.mv || FXART.mv === CF.DEFENCE, own = CF.MOVES[id][FXART.mv];
    if (own && P[own]) return named(cx, id, own, x, id === 'grid' ? y - r / 2 : y, id === 'grid' ? r / 2 : r, id === 'grid' ? r / 2 : r, f, on, t);
    if (!guard && (id === 'grid' || id === 'constellation')) return proj(cx, id, id === 'grid' ? 'rect' : 'circle', x, y, r, f, on, t);
    const S = CF.SPIN, w = CF.WALL[id];
    switch (id) {
      case 'swirl': return disc(cx, A, P.swirl_ring, S.swirl_ring, x, y, r, f, on, t);
      case 'constellation': return disc(cx, A, P.constellation_ring, S.constellation_ring, x, y, r, f, on, t);
      case 'dot': return disc(cx, A, P.dot_ring, 0, x, y, r, f, on, t);
      case 'mosaic': return guard ? put(cx, A, P.mosaic_tall, x, y - 6, CF.SCREEN[0], CF.SCREEN[1], f, on, t, 0, 1) : put(cx, A, P.mosaic_tall, x, y, CF.GRAB[0], CF.GRAB[1], f, on, t, 0, 1);
      case 'grid': return flat(cx, A, P.grid_wall, x + f * w[0], y, w[1] / 2, w[2] * r / 2, f, on, t);
      case 'wave': return flat(cx, A, P.wave_wall, x + f * w[0], y, w[1] / 2, w[2] * r / 2, f, on, t);
      default: return flat(cx, A, P.howl_wall, x + f * w[0], y, w[1] / 2, w[2] * r / 2, f, on, t);
    }
  }
  // new moves name their own picture (MOVES): drawn over the hit shape with middle (x, y) and half sizes hw, hh
  function named(cx, id, name, x, y, hw, hh, f, on, t) {
    const A = ART[id], e = P[name]; if (!has(A) || !e || hw <= 0) return false;
    return put(cx, A, e, x, y, 2 * hw, 2 * hh, f, on, t, (CF.SPIN[name] || 0) * t * f, 1);
  }
  // mv: the sim move being drawn, set by index.html before each draw call (0 = not told)
  const FXART = { FXART_CONFIG, want, ready, proj, box, mine, defence, named, shown, mv: 0 };
  root.FXART = FXART;
})(typeof window !== 'undefined' ? window : globalThis);
