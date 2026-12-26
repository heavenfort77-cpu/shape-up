"""Roster poses for the Blender line/id passes (world-axis rotations about each bone head, degrees, applied in order;
the character faces -y, its left side (L) is the front side on screen). Used by swirl_fighter.py POSE=<id>."""
FIGHTERS = {
    # Quadra (grid): upright square stance, staff-bar held level in both fists, thrust forward
    'grid': dict(
        pose=[('J_Bip_L_UpperLeg', 'X', -30), ('J_Bip_L_LowerLeg', 'X', 35), ('J_Bip_L_UpperLeg', 'Y', 10),
              ('J_Bip_R_UpperLeg', 'X', 25), ('J_Bip_R_LowerLeg', 'X', 15), ('J_Bip_R_UpperLeg', 'Y', -10),
              ('J_Bip_C_Spine', 'X', 6),
              ('J_Bip_L_UpperArm', 'Y', 70), ('J_Bip_L_UpperArm', 'X', -70), ('J_Bip_L_LowerArm', 'X', -20),
              ('J_Bip_R_UpperArm', 'Y', -78), ('J_Bip_R_UpperArm', 'X', -10), ('J_Bip_R_LowerArm', 'X', -55)],
        grip=('L', 'R'), expr={'Fcl_EYE_Angry': .5, 'Fcl_MTH_Close': .6}, hair=False,
        scale={'J_Bip_C_UpperChest': (1.12, 1, 1)}),
    # Vektor (geometric abstraction): springing off the back foot, front knee up, throwing arm flung high
    'constellation': dict(
        pose=[('J_Bip_L_UpperLeg', 'X', -85), ('J_Bip_L_LowerLeg', 'X', 100),
              ('J_Bip_R_UpperLeg', 'X', 20), ('J_Bip_R_LowerLeg', 'X', 20),
              ('J_Bip_C_Spine', 'X', 8),
              ('J_Bip_L_UpperArm', 'Y', 15), ('J_Bip_L_UpperArm', 'X', -60), ('J_Bip_L_LowerArm', 'X', -25),
              ('J_Bip_R_UpperArm', 'Y', -60), ('J_Bip_R_UpperArm', 'X', 40), ('J_Bip_R_LowerArm', 'Z', 40)],
        grip=('R',), expr={'Fcl_ALL_Fun': .8}, hair=False, scale={}),
    # Gilda (gold mosaic): tall still column, front hand raised palm out, other hand at the waist
    'mosaic': dict(
        pose=[('J_Bip_L_UpperLeg', 'X', -8), ('J_Bip_R_UpperLeg', 'X', 6),
              ('J_Bip_C_Neck', 'X', -6),
              ('J_Bip_L_UpperArm', 'Y', 40), ('J_Bip_L_UpperArm', 'X', -40), ('J_Bip_L_LowerArm', 'X', -70), ('J_Bip_L_Hand', 'X', 60),
              ('J_Bip_R_UpperArm', 'Y', -75), ('J_Bip_R_LowerArm', 'Z', 70)],
        grip=(), expr={'Fcl_EYE_Joy': .35, 'Fcl_MTH_Close': .5}, hair=False,
        scale={'J_Bip_C_Neck': (1, 1.15, 1)}),
    # Namiko (ukiyo-e wave): deep crouch, front arm sweeping forward like a breaking crest, fingers curled as claws
    'wave': dict(
        pose=[('J_Bip_L_UpperLeg', 'X', -95), ('J_Bip_L_LowerLeg', 'X', 110), ('J_Bip_L_UpperLeg', 'Y', 10),
              ('J_Bip_R_UpperLeg', 'X', 10), ('J_Bip_R_LowerLeg', 'X', 70),
              ('J_Bip_C_Spine', 'X', 35), ('J_Bip_C_Neck', 'X', -30),
              ('J_Bip_L_UpperArm', 'Y', 30), ('J_Bip_L_UpperArm', 'X', -45), ('J_Bip_L_LowerArm', 'FLEX', 85),
              ('J_Bip_R_UpperArm', 'Y', -20), ('J_Bip_R_UpperArm', 'X', 50)],
        grip=(), claw=('L',), expr={'Fcl_ALL_Angry': .7}, hair=False, scale={}),
    # Wail (expressionist bands): leaning back from the hips, both hands cupped at the mouth, howling forward
    'howl': dict(
        pose=[('J_Bip_L_UpperLeg', 'X', -20), ('J_Bip_L_LowerLeg', 'X', 20),
              ('J_Bip_R_UpperLeg', 'X', 15), ('J_Bip_R_LowerLeg', 'X', 30),
              ('J_Bip_C_Spine', 'X', -14), ('J_Bip_C_Neck', 'X', 10),
              ('J_Bip_L_UpperArm', 'Y', 65), ('J_Bip_L_UpperArm', 'X', -45), ('J_Bip_L_LowerArm', 'X', -120),
              ('J_Bip_R_UpperArm', 'Y', -65), ('J_Bip_R_UpperArm', 'X', -45), ('J_Bip_R_LowerArm', 'X', -120)],
        grip=(), expr={'Fcl_MTH_O': 1.0, 'Fcl_EYE_Surprised': .8, 'Fcl_BRW_Sorrow': .8}, hair=False,
        scale={'J_Bip_C_Head': (.94, .94, .94)}),
    # Pointelle (pointillist dots): poised, parasol on the back shoulder, front hand flicking dots
    'dot': dict(
        pose=[('J_Bip_L_UpperLeg', 'X', -15), ('J_Bip_R_UpperLeg', 'X', 12), ('J_Bip_R_LowerLeg', 'X', 20),
              ('J_Bip_C_Spine', 'X', 4),
              ('J_Bip_L_UpperArm', 'Y', 45), ('J_Bip_L_UpperArm', 'X', -55), ('J_Bip_L_LowerArm', 'X', -20), ('J_Bip_L_Hand', 'X', 40),
              ('J_Bip_R_UpperArm', 'Y', -55), ('J_Bip_R_UpperArm', 'X', -20), ('J_Bip_R_LowerArm', 'X', -100)],
        grip=('R',), expr={'Fcl_ALL_Joy': .6}, hair=True, scale={}),
    # Monolith (suprematist blocks): broad and heavy, wide stance, both fists forward like two blocks
    'block': dict(
        pose=[('J_Bip_L_UpperLeg', 'X', -35), ('J_Bip_L_LowerLeg', 'X', 45), ('J_Bip_L_UpperLeg', 'Y', 16),
              ('J_Bip_R_UpperLeg', 'X', 26), ('J_Bip_R_LowerLeg', 'X', 20), ('J_Bip_R_UpperLeg', 'Y', -16),
              ('J_Bip_C_Spine', 'X', 12),
              ('J_Bip_L_UpperArm', 'Y', 60), ('J_Bip_L_UpperArm', 'X', -60), ('J_Bip_L_LowerArm', 'X', -70),
              ('J_Bip_R_UpperArm', 'Y', -60), ('J_Bip_R_UpperArm', 'X', -60), ('J_Bip_R_LowerArm', 'X', -70)],
        grip=('L', 'R'), expr={'Fcl_ALL_Angry': 1.0}, hair=False,
        scale={'J_Bip_C_UpperChest': (1.3, 1.1, 1.15), 'J_Bip_C_Hips': (1.1, 1, 1)}),
}
