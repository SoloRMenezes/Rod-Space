// Body, markings, flame and smoke are kept separate so silhouettes still read
// at short range and the motor and trail remain identifiable in flight.
const paint=(body,mark,flame,smoke,length,width,fin,plume,trail)=>({body,mark,flame,smoke,length,width,fin,plume,trail});
export const missileStyles={
 medium:paint(0xdbded5,0x354858,0xffd5a5,0xd4d8cf,1.00,1.00,'cross',1.0,1.00),
 dive:paint(0x9ca6a3,0xba642c,0xffa458,0xd9c4aa,1.06,1.26,'delta',1.35,1.42),
 glide:paint(0xe1e7e8,0x658faf,0xc0e5ff,0xd6e8ed,1.05,.87,'wing',1.15,.84),
 flank:paint(0xd0c8b4,0xd3a241,0xffbf55,0xe3ce9c,.97,1.06,'canard',1.20,1.12),
 turnback:paint(0x9b9f9e,0xbe4f43,0xff7650,0xc4b6b2,.90,1.19,'wide',1.40,1.30),
 tail:paint(0xb7bbb0,0x747750,0xffd47e,0xe2d6b7,1.03,.96,'stub',.76,.70),
 surface:paint(0x707f8b,0xe27834,0xd8f5ff,0xe0f3f5,1.19,1.34,'delta',1.55,1.58),
 lead:paint(0xe2e5df,0x4777b4,0x8bc4ff,0xc4dce9,1.39,.82,'stub',1.42,.84),
 relock:paint(0xc9cad3,0x826b9b,0xc0a1ff,0xd0c6e7,1.08,1.02,'canard',1.18,1.02),
 quad:paint(0xd2c7af,0xe0ad49,0xffc56d,0xe7d9bb,.82,.92,'delta',.95,.80),
 sprint:paint(0xebe6d0,0xb7802c,0xffec9e,0xece1b6,1.33,.85,'stub',1.88,1.30),
 steady:paint(0xb2c2ca,0x476578,0x9dd6e6,0xc3dce2,1.10,1.16,'wide',1.05,1.24),
 quick:paint(0xc5c3c0,0xbf7059,0xff8e66,0xe3c7b9,.80,1.04,'cross',1.22,.91),
 moon:paint(0xd9dfe9,0x665b97,0xa9d2ff,0xc6d8f6,1.18,.97,'canard',1.45,1.12),
};
const moonLower={...missileStyles.moon,mark:0x92719f,flame:0xd9a5ff,smoke:0xe1c8f3};
export const missileTypes=Object.keys(missileStyles);
export const missileStyle=shot=>shot.flight==='moon'&&shot.lane<0?moonLower:missileStyles[shot.flight]??missileStyles.medium;
