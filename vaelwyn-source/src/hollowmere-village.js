// Saved building transforms from the Terrain Lab.
export const hollowmereHomes=[
  {
    "key": "tavern",
    "x": -5.073816756640639,
    "z": 9.310603317619101,
    "height": 8.022857142857143,
    "rotation": 3.141592653589793,
    "radius": 4.234285714285714
  },
  {
    "key": "homeA",
    "x": 3.536175361912075,
    "z": 7.518618387615541,
    "height": 5.682857142857142,
    "rotation": 3.141592653589793,
    "radius": 3.008571428571429
  },
  {
    "key": "homeB",
    "x": -3.9937367717905294,
    "z": 14.97907455500044,
    "height": 5.794285714285715,
    "rotation": 1.5872664625997164,
    "radius": 3.12
  },
  {
    "key": "homeA",
    "x": -9.34063130739605,
    "z": 3.3638740912784773,
    "height": 5.794285714285715,
    "rotation": -4.017993877991494,
    "radius": 3.12
  },
  {
    "key": "market",
    "x": 8.727549073686253,
    "z": -2.739945667104676,
    "height": 4.902857142857143,
    "rotation": -1.5745329251994329,
    "radius": 2.8971428571428577
  },
  {
    "key": "homeA",
    "x": -10.083011960718492,
    "z": -7.3703128809247955,
    "height": 5.682857142857142,
    "rotation": 1.1,
    "radius": 3.12
  },
  {
    "key": "church",
    "x": -5.131045817914316,
    "z": -12.386171646488174,
    "height": 10.028571428571427,
    "rotation": 0.650934149601134,
    "radius": 4.457142857142857
  },
  {
    "key": "mill",
    "x": -18.308403216493623,
    "z": 0.9382465818650545,
    "height": 11.142857142857144,
    "rotation": -3.1307274153917777,
    "radius": 4.234285714285714
  },
  {
    "key": "homeB",
    "x": 8.362255725337256,
    "z": -10.073487090430131,
    "height": 5.905714285714285,
    "rotation": -1.5745329251994329,
    "radius": 3.008571428571429
  },
  {
    "key": "well",
    "x": -0.07509879274745096,
    "z": -1.8098504562773166,
    "height": 3.6,
    "rotation": 0,
    "radius": 1.6500000000000001
  }
];

// Residential plots sit beside the saved road cells, with entrances facing the road.
hollowmereHomes.push(...[
  ['homeA',-22.143,-9.286,5.75,0],
  ['homeB',-5.714,-20.714,5.9,1.5708],
  ['homeA',-5.714,-27.857,5.7,1.5708],
  ['homeB',-25.714,5,5.9,-2.7611],
  ['homeA',-5.714,22.143,5.7,1.5708],
  ['homeB',5,22.857,5.9,-1.5708],
  ['homeA',-5.714,29.286,5.7,1.5708],
  ['homeB',15.714,25.714,5.9,2.3562]
].map(([key,x,z,height,rotation])=>({key,x,z,height,rotation,radius:3.12})));

// Bram's smithy faces the road, clear of the existing houses.
hollowmereHomes.push({key:'forge',x:-31,z:-8,height:6.4,rotation:.5790742693677305,radius:3.4});
