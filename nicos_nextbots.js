// --- DOM references ---
        const canvas = document.getElementById('screen'); // Used as WebGLRenderer target
        const settingsMenu = document.getElementById('settings-menu');
        const sensSlider = document.getElementById('sens-slider');
        const sensValDisplay = document.getElementById('sens-val');
        const closeSettings = document.getElementById('close-settings');

        // Cheats menu DOM
        const cheatsMenu = document.getElementById('cheats-menu');
        const phaseToggle = document.getElementById('phase-toggle');
        const closeCheats = document.getElementById('close-cheats');

        // --- MAP ---
        // 24x24 map: only outer walls (1s), all interior floor (0s).
        // Each map unit now corresponds to a 2x2 block in world coordinates.
        // Player (1.5,1.5) and bot (10.5,10.5) are valid open positions (multiplied by 2 for world coords).
        const requestedMap=new URLSearchParams(location.search).get('map');
        const requestedDevice=new URLSearchParams(location.search).get('device');
        const IS_PHONE=requestedDevice==='phone'||(requestedDevice!=='host'&&(navigator.userAgentData?.mobile||/iPhone|iPod|Android.+Mobile|Windows Phone/i.test(navigator.userAgent)));
        const LAN_GAME_KEY='nicos-nextbots-crossplatform-v1';
        const PUBLIC_GAME_KEY='nicos-nextbots-public-v1';
        function activeRoomKey(){return sessionStorage.getItem('nicos-multiplayer-mode')==='public'?PUBLIC_GAME_KEY:LAN_GAME_KEY}
        const MAP_ID=['garage','annex','manhattan','tokyo','training'].includes(requestedMap)?requestedMap:'garage';
        const IS_GARAGE=MAP_ID==='garage',IS_DOCKS=MAP_ID==='annex';
        const MAP_NAMES={garage:'Central Garage',annex:'Container Terminal',manhattan:'Web Weavers — Manhattan',tokyo:'Tokyo Drift — Tokyo',training:'Tokyo Drift — Blank Map'};
        document.title=`Nico's Nextbots — ${MAP_NAMES[MAP_ID]}`;
        const RANDOM_MAPS=['garage','annex','manhattan','tokyo','training'];
        function queueRandomGame(mode){
            const previous=localStorage.getItem('nicos-last-random-map');
            const choices=RANDOM_MAPS.filter(map=>map!==previous);
            const selected=choices[Math.floor(Math.random()*choices.length)];
            localStorage.setItem('nicos-last-random-map',selected);
            sessionStorage.setItem('nicos-random-game',mode);
            const url=new URL(location.href);url.searchParams.set('map',selected);location.href=url;
        }
const MAP_LAYOUTS={
    garage:{vertical:[35,70,105],horizontal:[24,48,72],verticalDoors:[12,42,82],horizontalDoors:[18,53,88,122]},
    annex:{vertical:[],horizontal:[],verticalDoors:[],horizontalDoors:[]},
    manhattan:{vertical:[],horizontal:[],verticalDoors:[],horizontalDoors:[]},
    tokyo:{vertical:[],horizontal:[],verticalDoors:[],horizontalDoors:[]},
    training:{vertical:[],horizontal:[],verticalDoors:[],horizontalDoors:[]}
};
const SCENERY_BOXES=[];
const SOURCE_PARKS=[],SOURCE_LOTS=[],SOURCE_TREES=[];
// Direct ports retain the source games' full world dimensions. Nico map units
// are two world units, so source coordinates divide by two—not four.
const SOURCE_SCALE=2;
const SOURCE_MAP_SIZE={annex:[180,140],manhattan:[368,384],tokyo:[468,468],training:[560,560]};
if(MAP_ID==='manhattan'){
    // Copied from Web Weavers' Manhattan generator: same blocks, street widths,
    // seed, park decisions, diagonal avenue and building-layout decisions.
    const blocksX=8,blocksZ=12,blockX=64,blockZ=42,streetX=28,streetZ=22,tileX=92,tileZ=64,halfX=368,halfZ=384;
    let seed=0x5f3759df;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
    const add=(cx,cz,w,d,h,color)=>SCENERY_BOXES.push({x:(cx-w/2+halfX)/SOURCE_SCALE,y:(cz-d/2+halfZ)/SOURCE_SCALE,w:w/SOURCE_SCALE,d:d/SOURCE_SCALE,h,c:[0xc9564f,0xe0a458,0x6a8caf,0xc7b198,0x8fae6b,0xb46a5a,0x9aa5b1][color%7],kind:'manhattan'});
    for(let ix=0;ix<blocksX;ix++)for(let iz=0;iz<blocksZ;iz++){
        const bx=-halfX+ix*tileX+tileX/2+(random()-.5)*5,bz=-halfZ+iz*tileZ+tileZ/2+(random()-.5)*4;
        SOURCE_LOTS.push({x:(bx-blockX/2+halfX)/SOURCE_SCALE,y:(bz-blockZ/2+halfZ)/SOURCE_SCALE,w:blockX/SOURCE_SCALE,d:blockZ/SOURCE_SCALE});
        const nearCenter=Math.abs(ix-(blocksX-1)/2)<1.7&&Math.abs(iz-(blocksZ-1)/2)<2.3;
        const landmark=random()<(nearCenter?.7:.2),diagonal=Math.abs(bz+bx*.64)<20,isPark=!nearCenter&&random()<.08;
        if(isPark){
            SOURCE_PARKS.push({x:(bx-blockX*.43+halfX)/SOURCE_SCALE,y:(bz-blockZ*.43+halfZ)/SOURCE_SCALE,w:blockX*.86/SOURCE_SCALE,d:blockZ*.86/SOURCE_SCALE,kind:'manhattan'});
            // Copied seeded park placement calls preserve the source builder's RNG sequence.
            for(let treeIndex=0;treeIndex<6;treeIndex++){const angle=random()*Math.PI*2,radius=random()*14;SOURCE_TREES.push({x:(bx+Math.cos(angle)*radius+halfX)/SOURCE_SCALE,y:(bz+Math.sin(angle)*radius+halfZ)/SOURCE_SCALE,s:.8+random()*.45})}
            continue
        }
        if(diagonal)continue;
        const layout=random();
        if(layout<.46)add(bx,bz,blockX*(.84+random()*.1),blockZ*(.82+random()*.12),landmark?190+random()*150:95+random()*125,ix+iz);
        else if(layout<.86){add(bx-blockX*.245,bz,blockX*.46,blockZ*.9,landmark?170+random()*145:100+random()*120,ix);add(bx+blockX*.245,bz,blockX*.46,blockZ*.9,85+random()*115,iz+3)}
        else {const d=blockZ*.43;add(bx-blockX*.25,bz-blockZ*.23,blockX*.44,d,100+random()*145,ix);add(bx+blockX*.25,bz-blockZ*.23,blockX*.44,d,90+random()*130,iz+2);add(bx,bz+blockZ*.24,blockX*.92,d,115+random()*155,ix+iz+4)}
    }
}
if(MAP_ID==='tokyo'){
    // Copied from Tokyo Drift's city generator: its 15-road circular city,
    // four-building lots, parks, tower clearing and seeded height profile.
    const radius=468,road=8.2,centres=Array.from({length:15},(_,i)=>(i-7)*60),ranges=centres.slice(0,-1).map(v=>v+30);
    let seed=9347;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
    const add=(cx,cz,w,d,h,rural=false,style=0)=>SCENERY_BOXES.push({x:(cx-w/2+radius)/SOURCE_SCALE,y:(cz-d/2+radius)/SOURCE_SCALE,w:w/SOURCE_SCALE,d:d/SOURCE_SCALE,h,c:[0x4b565e,0x62534e,0x60686a,0x4b515a,0x807567][style],style,kind:'tokyo',rural});
    const parking=[[150,150],[-150,210],[210,-150]];
    ranges.forEach((cx,ix)=>ranges.forEach((cz,iz)=>{
        if(parking.some(([x,z])=>x===cx&&z===cz))return;
        const blockRadius=Math.hypot(cx,cz);
        if(blockRadius+30<415&&blockRadius>88&&(ix*7+iz*11)%23===0){SOURCE_PARKS.push({x:(cx-21+radius)/SOURCE_SCALE,y:(cz-21+radius)/SOURCE_SCALE,w:42/SOURCE_SCALE,d:42/SOURCE_SCALE,kind:'tokyo'});return}
        for(const dx of [-11,11])for(const dz of [-11,11]){
            const x=cx+dx,z=cz+dz,r=Math.hypot(x,z),rural=r>345||(r>255&&random()<(r-255)/90),w=rural?13+random()*3:17+random()*2,d=rural?13+random()*3:17+random()*2;
            if(r+Math.hypot(w,d)/2>447-road-3||r<55+Math.hypot(w,d)/2)continue;
            const h=rural?6+random()*6:r>250?18+random()*32:random()<.18?18+random()*14:85+random()*78,style=Math.floor(random()*5);add(x,z,w,d,h,rural,style);
        }
    }));
}
const MAP = (() => {
            const [width,height]=SOURCE_MAP_SIZE[MAP_ID]||[140,96];
            const layout=MAP_LAYOUTS[MAP_ID];
            const map = Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>x===0||y===0||x===width-1||y===height-1?1:0));
            // Each layout uses broad sightlines and loading doors, but changes
            // the room rhythm enough to require different escape routes.
            for(const x of layout.vertical)for(let y=1;y<height-1;y++)if(!layout.verticalDoors.some(door=>Math.abs(y-door)<=4))map[y][x]=1;
            for(const y of layout.horizontal)for(let x=1;x<width-1;x++)if(!layout.horizontalDoors.some(door=>Math.abs(x-door)<=5))map[y][x]=1;
            // Value 2 marks individual support columns. Keep a proper walking gap
            // around every room wall so columns never pinch players against it.
            const clearOfWall=(x,y)=>{
                for(let yy=y-3;yy<=y+3;yy++)for(let xx=x-3;xx<=x+3;xx++)if(map[yy]?.[xx]===1)return false;
                return true;
            };
            if(IS_GARAGE)for(let y=10;y<height-8;y+=14)for(let x=10;x<width-8;x+=14)if(map[y][x]===0&&clearOfWall(x,y))map[y][x]=2;
            for(const box of SCENERY_BOXES)for(let y=Math.floor(box.y);y<=Math.ceil(box.y+box.d);y++)for(let x=Math.floor(box.x);x<=Math.ceil(box.x+box.w);x++)if(map[y])map[y][x]=3;
            if(MAP_ID==='manhattan')for(let y=0;y<height;y++)for(let x=0;x<width;x++){const wx=(x-width/2)*2,wz=(y-height/2)*2;if(Math.pow(Math.abs(wx)/426,6)+Math.pow(Math.abs(wz)/436,6)>1)map[y][x]=1}
            if(MAP_ID==='tokyo')for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(Math.hypot(x-width/2,y-height/2)>232)map[y][x]=1;
            if(MAP_ID==='training')for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(Math.hypot(x-width/2,y-height/2)>280)map[y][x]=1;
            return map;
        })();
        // Spatial index for building collision; exact dimensions match meshes.
        // The old global scan ran for every movement candidate.
        const BUILDING_BUCKET_SIZE=8,buildingBuckets=new Map();
        for(const box of SCENERY_BOXES){
            for(let bx=Math.floor(box.x/BUILDING_BUCKET_SIZE);bx<=Math.floor((box.x+box.w)/BUILDING_BUCKET_SIZE);bx++)
            for(let by=Math.floor(box.y/BUILDING_BUCKET_SIZE);by<=Math.floor((box.y+box.d)/BUILDING_BUCKET_SIZE);by++){
                const key=bx+','+by;
                if(!buildingBuckets.has(key))buildingBuckets.set(key,[]);
                buildingBuckets.get(key).push(box);
            }
        }
        const sourceBuildingBlocked=(x,y,radius=.32)=>{
            for(let bx=Math.floor((x-radius)/BUILDING_BUCKET_SIZE);bx<=Math.floor((x+radius)/BUILDING_BUCKET_SIZE);bx++)
            for(let by=Math.floor((y-radius)/BUILDING_BUCKET_SIZE);by<=Math.floor((y+radius)/BUILDING_BUCKET_SIZE);by++){
                if(buildingBuckets.get(bx+','+by)?.some(box=>x+radius>box.x&&x-radius<box.x+box.w&&y+radius>box.y&&y-radius<box.y+box.d))return true;
            }
            return false;
        };
        const navBlocked=(x,y,margin=.24)=>{
            if(x<1||y<1||x>=MAP_SIZE_X-1||y>=MAP_SIZE_Y-1)return true;
            for(const [dx,dy] of [[0,0],[-margin,0],[margin,0],[0,-margin],[0,margin]]){
                const cell=MAP[Math.floor(y+dy)]?.[Math.floor(x+dx)];
                if(cell===undefined||cell===1||cell===2)return true;
            }
            return SCENERY_BOXES.length>0&&sourceBuildingBlocked(x,y,margin);
        };
        const MAP_SIZE_Y = MAP.length;
        const MAP_SIZE_X = MAP[0].length;
        const FLOOR_HEIGHT=8;
        const FLOOR_COUNT=IS_GARAGE?5:1;
        const FLOOR_LEVELS=Array.from({length:FLOOR_COUNT},(_,index)=>index*FLOOR_HEIGHT);
        const GARAGE_BARRIERS=[
            [[18,10,18,22],[50,31,64,31],[91,58,91,69],[112,82,128,82]],
            [[12,37,27,37],[48,12,48,22],[78,80,96,80],[119,55,119,67]],
            [[17,61,31,61],[54,78,54,88],[82,34,99,34],[122,15,122,25]],
            [[13,14,29,14],[44,57,60,57],[84,76,84,88],[113,35,130,35]],
            [[20,81,35,81],[52,13,66,13],[88,55,103,55],[120,72,120,86]]
        ];
        const ANNEX_BARRIERS=[
            [[14,18,14,29],[39,45,53,45],[73,14,88,14],[116,74,132,74]],
            [[18,77,34,77],[48,16,48,28],[76,50,92,50],[121,18,121,31]],
            [[12,39,27,39],[43,82,59,82],[82,20,98,20],[113,58,130,58]],
            [[16,14,32,14],[50,51,65,51],[78,79,94,79],[118,35,118,48]],
            [[13,69,29,69],[45,25,61,25],[87,48,103,48],[114,83,132,83]]
        ];
        const FLOOR_BARRIERS=IS_GARAGE?GARAGE_BARRIERS:[[]];
        const SPAWN_FLOOR_INDEX=IS_GARAGE?2:0;
        const SPAWN_FLOOR_Y=FLOOR_LEVELS[SPAWN_FLOOR_INDEX];
        const BUILDING_HEIGHT=IS_GARAGE?FLOOR_COUNT*FLOOR_HEIGHT+3:3.2;
        const clampFloorIndex=index=>Math.max(0,Math.min(FLOOR_COUNT-1,index));
        const floorIndexAtHeight=height=>clampFloorIndex(Math.round(height/FLOOR_HEIGHT));
        const floorBaseAtHeight=height=>FLOOR_LEVELS[floorIndexAtHeight(height)];
        const RAMPS=IS_GARAGE?[
            {floor:0,x1:7,x2:27,y1:7,y2:14,reverse:false},{floor:0,x1:113,x2:133,y1:44,y2:51,reverse:true},
            {floor:1,x1:7,x2:27,y1:81,y2:88,reverse:false},{floor:1,x1:113,x2:133,y1:7,y2:14,reverse:true},
            {floor:2,x1:7,x2:27,y1:44,y2:51,reverse:false},{floor:2,x1:113,x2:133,y1:81,y2:88,reverse:true},
            {floor:3,x1:43,x2:63,y1:7,y2:14,reverse:false},{floor:3,x1:77,x2:97,y1:81,y2:88,reverse:true}
        ]:[];
        const CONTAINER_LEVEL_HEIGHT=3.8;
        const YARD_CONTAINERS=[];
        const YARD_ACCESS_RAMPS=[];
        if(IS_DOCKS){
            const colors=[0xb84035,0x315f8d,0xd08a24,0x32745a,0xa94732,0xd8d4c7];
            const addStack=(x,y,w,d,levels,color,open=false)=>YARD_CONTAINERS.push({x,y,w:Math.min(w,10),d:Math.min(d,9),h:Math.min(levels,4)*CONTAINER_LEVEL_HEIGHT,c:colors[color%colors.length],open});
            // Four organised terminal quadrants. The two central container walls
            // divide the yard while deliberate 7-unit gate slits keep every area connected.
            const lanes=[12,27,42,91,106,121];
            lanes.forEach((y,row)=>{
                for(let x=9;x<=70;x+=12)addStack(x,y,10,3,1+(x/12+row)%4,row+Math.round(x));
                for(let x=101;x<=162;x+=12)addStack(x,y,10,3,1+((x/12+row+1)%4),row+Math.round(x));
            });
            for(const y of [8,20,35,49,84,98,113,127]){
                if(y<53||y>81){addStack(86,y,3,9,1+(y%4),y);addStack(91,y,3,9,1+((y+1)%4),y+2)}
            }
            for(const x of [8,20,34,48,62,104,118,132,146,160]){
                if(x<75||x>101){addStack(x,66,10,3,1+(x%4),x);addStack(x,72,10,3,1+((x+2)%4),x+3)}
            }
            // Walk-through containers have real side walls, a roof and open hinged doors.
            addStack(43,57,10,3,1,3,true);addStack(122,78,10,3,1,1,true);
            addStack(78,24,3,9,2,4,true);addStack(97,103,3,9,1,2,true);
            // Every height change has its own ramp: ground→1, 1→2, 2→3 and 3→4.
            const rampChain=(x,y,levels)=>{for(let level=0;level<levels;level++)YARD_ACCESS_RAMPS.push({x1:x+level*5,x2:x+level*5+4,y1:y,y2:y+3,base:level*CONTAINER_LEVEL_HEIGHT,h:(level+1)*CONTAINER_LEVEL_HEIGHT,reverse:false});addStack(x+levels*5-1,y,6,3,levels,x+y)};
            rampChain(5,12,4);rampChain(151,42,3);rampChain(6,106,3);rampChain(150,121,4);
            rampChain(68,61,2);rampChain(104,76,2);
        }
        const FLOOR_CAR_SPOTS=FLOOR_LEVELS.map((_,floor)=>{
            if(!IS_GARAGE)return [];
            const rows=[[17,40,79],[15,38,62,81],[18,42,77],[14,36,60,83],[17,40,64,80]][floor],spots=[];
            const hitsBarrier=(x,y)=>FLOOR_BARRIERS[floor].some(([x1,y1,x2,y2])=>x1===x2?Math.abs(x-x1)<3&&y>=Math.min(y1,y2)-5&&y<=Math.max(y1,y2)+5:Math.abs(y-y1)<5&&x>=Math.min(x1,x2)-3&&x<=Math.max(x1,x2)+3);
            const clearCar=(x,y,type)=>{
                const w=[3.5,3.55,3.8,3.9][type]/4+.45,l=[6.2,7.1,6.8,7.5][type]/4+.45;
                for(let yy=Math.floor(y-l);yy<=Math.ceil(y+l);yy++)
                  for(let xx=Math.floor(x-w);xx<=Math.ceil(x+w);xx++){
                    if(MAP[yy]?.[xx]!==0||rampAt(xx,yy)||hitsBarrier(xx,yy))return false;
                  }
                return true;
            };
            rows.forEach((cy,row)=>{for(let cx=10+(row%2)*8;cx<MAP_SIZE_X-9;cx+=13+((floor+row)%3)){
                const type=(floor+row+cx)%4;
                if(Math.abs(cx-70)>10&&clearCar(cx,cy,type))spots.push([cx,cy,type]);
            }});
            return spots;
        });
        // Clear only the ramp and its immediate approach. The old oversized
        // rectangle erased nearby divider walls and created a road-sized gap.
        for(const ramp of RAMPS)for(let y=Math.max(1,ramp.y1-2);y<=Math.min(MAP_SIZE_Y-2,ramp.y2+2);y++)for(let x=Math.max(1,ramp.x1-3);x<=Math.min(MAP_SIZE_X-2,ramp.x2+3);x++)MAP[y][x]=0;
        function rampAt(x,y,current=null){
            const candidates=RAMPS.filter(r=>x>=r.x1&&x<=r.x2&&y>=r.y1&&y<=r.y2);
            if(current===null)return candidates[0];
            const floor=floorIndexAtHeight(current);return candidates.find(r=>r.floor===floor||r.floor+1===floor);
        }
        function canEnterRamp(x,y){
            const target=rampAt(x,y,player.floorY);
            if(!target)return true;
            // A level-matched surface may be entered anywhere it is not
            // physically separated by a guardrail. Remove the previous
            // invisible x-end gate and use actual ramp-height continuity.
            const desired=rampSurfaceHeightAt(x,y,player.floorY);
            return Math.abs(desired-player.floorY)<=1.45||
                !!rampAt(player.x,player.y,player.floorY);
        }
        // Only the lower-level retaining walls have collision. The former
        // rampWallAt tested the upper-storey edge too, creating an invisible wall
        // beside the landing even though the walkway was visibly unobstructed.
        function rampWallAt(x,y,current=0){
            // Physical masonry only: triangular side walls below a ramp,
            // and its full-height high end. Never collide at the upper floor.
            return RAMPS.some(r=>{
                if(floorBaseAtHeight(current)!==r.floor*FLOOR_HEIGHT)return false;
                if(x<r.x1-.14||x>r.x2+.14||y<r.y1-.14||y>r.y2+.14)return false;
                const t=Math.max(0,Math.min(1,(x-r.x1)/(r.x2-r.x1)));
                const clearance=(r.reverse?1-t:t)*FLOOR_HEIGHT-.28;
                if(clearance<=1.4)return false;
                const side=Math.abs(y-r.y1)<.32||Math.abs(y-r.y2)<.32;
                const highEnd=Math.abs(x-(r.reverse?r.x1:r.x2))<.30;
                return side||highEnd;
            });
        }
        function rampSurfaceHeightAt(x,y,current=0){
            const ramp=rampAt(x,y,current);if(!ramp)return floorBaseAtHeight(current);
            let t=(x-ramp.x1)/(ramp.x2-ramp.x1);if(ramp.reverse)t=1-t;
            return ramp.floor*FLOOR_HEIGHT+t*FLOOR_HEIGHT;
        }
        const yardRampAt=(x,y)=>YARD_ACCESS_RAMPS.find(r=>x>=r.x1&&x<=r.x2&&y>=r.y1&&y<=r.y2);
        // Container collision is queried several times per movement frame. Keep
        // a small spatial bucket per map cell instead of scanning every stack.
        const YARD_CONTAINER_GRID=Array.from({length:MAP_SIZE_X*MAP_SIZE_Y},()=>[]);
        for(const container of YARD_CONTAINERS)for(let y=Math.max(0,Math.floor(container.y));y<Math.min(MAP_SIZE_Y,Math.ceil(container.y+container.d));y++)for(let x=Math.max(0,Math.floor(container.x));x<Math.min(MAP_SIZE_X,Math.ceil(container.x+container.w));x++)YARD_CONTAINER_GRID[y*MAP_SIZE_X+x].push(container);
        const yardContainerAt=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y);if(ix<0||iy<0||ix>=MAP_SIZE_X||iy>=MAP_SIZE_Y)return;return YARD_CONTAINER_GRID[iy*MAP_SIZE_X+ix].find(c=>!c.open&&x>=c.x&&x<=c.x+c.w&&y>=c.y&&y<=c.y+c.d)};
        const yardContainerSideBlocked=(x,y,feet,radius=.32)=>{
            const seen=new Set();for(const px of [x-radius,x+radius])for(const py of [y-radius,y+radius]){
                const ix=Math.floor(px),iy=Math.floor(py);if(ix<0||iy<0||ix>=MAP_SIZE_X||iy>=MAP_SIZE_Y)continue;
                for(const c of YARD_CONTAINER_GRID[iy*MAP_SIZE_X+ix])if(!c.open&&!seen.has(c)){seen.add(c);if(c.h>feet+.05&&x+radius>c.x&&x-radius<c.x+c.w&&y+radius>c.y&&y-radius<c.y+c.d)return true}
            }return false;
        };
        const openContainerWallAt=(x,y)=>YARD_CONTAINERS.some(c=>{
            if(!c.open||x<c.x||x>c.x+c.w||y<c.y||y>c.y+c.d)return false;
            const horizontal=c.w>=c.d,cx=c.x+c.w/2,cy=c.y+c.d/2,wall=.045,doorHalf=.62;
            if(horizontal){const side=Math.min(Math.abs(y-c.y),Math.abs(y-(c.y+c.d)))<wall,end=Math.min(Math.abs(x-c.x),Math.abs(x-(c.x+c.w)))<wall;return side||(end&&Math.abs(y-cy)>doorHalf)}
            const side=Math.min(Math.abs(x-c.x),Math.abs(x-(c.x+c.w)))<wall,end=Math.min(Math.abs(y-c.y),Math.abs(y-(c.y+c.d)))<wall;return side||(end&&Math.abs(x-cx)>doorHalf);
        });
        function yardSurfaceHeightAt(x,y){
            const access=yardRampAt(x,y);
            if(access){let t=THREE.MathUtils.clamp((x-access.x1)/(access.x2-access.x1),0,1);if(access.reverse)t=1-t;return access.base+t*(access.h-access.base)}
            return yardContainerAt(x,y)?.h||0;
        }
        function surfaceHeightAt(x,y,current=0){return IS_DOCKS?yardSurfaceHeightAt(x,y):rampSurfaceHeightAt(x,y,current)}
        // Every floor-specific partition is clipped around ramp surfaces.
        // The visible wall meshes and solid collision cells share this list.
        const FLOOR_WALL_CELLS=FLOOR_BARRIERS.map((segments,floor)=>{
            const cells=[];
            for(const [x1,y1,x2,y2] of segments){
                const len=Math.max(Math.abs(x2-x1),Math.abs(y2-y1));
                for(let i=0;i<=len;i++){
                    const x=x1+Math.sign(x2-x1)*i,y=y1+Math.sign(y2-y1)*i;
                    const blocked=RAMPS.some(r=>{
                        if(r.floor!==floor&&r.floor+1!==floor)return false;
                        return x>=r.x1-1&&x<=r.x2+1&&y>=r.y1-1&&y<=r.y2+1;
                    });
                    if(!blocked)cells.push([x,y]);
                }
            }
            return cells;
        });
        function floorBarrierAt(x,y,floorY){
            return FLOOR_WALL_CELLS[floorIndexAtHeight(floorY)].some(([wx,wy])=>
                Math.abs(x-(wx+.5))<=.275&&Math.abs(y-(wy+.5))<=.275);
        }
        const carsForFloor=floorY=>FLOOR_CAR_SPOTS[floorIndexAtHeight(floorY)]||[];
        const CAR_SIZES=[[3.5,6.2],[3.55,7.1],[3.8,6.8],[3.9,7.5]];
        const CAR_BUCKET_SIZE=8;
        const CAR_HITBOXES=FLOOR_CAR_SPOTS.map((spots,floor)=>{
            const buckets=new Map();
            spots.forEach(([cx,cy,type])=>{
                const dims=CAR_SIZES[type],box={
                    minX:cx+(.5-dims[0]/4),maxX:cx+(.5+dims[0]/4),
                    minY:cy+(.5-dims[1]/4),maxY:cy+(.5+dims[1]/4)
                };
                for(let x=Math.floor(box.minX/CAR_BUCKET_SIZE);x<=Math.floor(box.maxX/CAR_BUCKET_SIZE);x++)
                for(let y=Math.floor(box.minY/CAR_BUCKET_SIZE);y<=Math.floor(box.maxY/CAR_BUCKET_SIZE);y++){
                    const key=x+','+y;
                    if(!buckets.has(key))buckets.set(key,[]);
                    buckets.get(key).push(box);
                }
            });
            return buckets;
        });
        const garageCarBlocked=(x,y,height,floorY=player.floorY)=>{
            if(!IS_GARAGE||height>2.25)return false;
            const buckets=CAR_HITBOXES[floorIndexAtHeight(floorY)];
            const radius=.32;
            for(let bx=Math.floor((x-radius)/CAR_BUCKET_SIZE);bx<=Math.floor((x+radius)/CAR_BUCKET_SIZE);bx++)
            for(let by=Math.floor((y-radius)/CAR_BUCKET_SIZE);by<=Math.floor((y+radius)/CAR_BUCKET_SIZE);by++){
                const list=buckets.get(bx+','+by);
                if(list?.some(box=>x+radius>box.minX&&x-radius<box.maxX&&y+radius>box.minY&&y-radius<box.maxY))return true;
            }
            return false;
        };
        const FLOOR_NAV_MAPS=FLOOR_LEVELS.map((floorY,floor)=>{
            const map=MAP.map(row=>row.slice());
            for(let y=1;y<MAP_SIZE_Y-1;y++)for(let x=1;x<MAP_SIZE_X-1;x++)
                if(floorBarrierAt(x,y,floorY)||navBlocked(x+.5,y+.5,.23))map[y][x]=1;
                else if(map[y][x]===3)map[y][x]=0;
            FLOOR_CAR_SPOTS[floor].forEach(([cx,cy])=>{for(let y=Math.floor(cy-2);y<=Math.ceil(cy+2);y++)for(let x=Math.floor(cx-1);x<=Math.ceil(cx+1);x++)if(map[y])map[y][x]=1;});
            // Nextbots may climb container stacks directly, so the dock navigation
            // grid keeps them traversable. Player collision still uses their real height.
            return map;
        });
        function beginRampRoute(bot,now){
            if(!RAMPS.length){bot.nextFloorChange=Infinity;return}
            const floorIndex=floorIndexAtHeight(bot.floorY),available=RAMPS.filter(r=>r.floor===floorIndex||r.floor+1===floorIndex),ramp=available[Math.floor(Math.random()*available.length)]||RAMPS[0],midY=(ramp.y1+ramp.y2)/2;
            const low={x:ramp.reverse?ramp.x2-.6:ramp.x1+.6,y:midY};
            const high={x:ramp.reverse?ramp.x1+.6:ramp.x2-.6,y:midY};
            const goUp=ramp.floor===floorIndex;
            bot.rampRoute=goUp?[low,high]:[high,low];
            bot.rampStep=0;bot.wanderX=bot.rampRoute[0].x;bot.wanderY=bot.rampRoute[0].y;
            bot.wanderUntil=now+20000;bot._path=null;
        }

        // --- Bot spawn point ---
        // We'll use a THREE.Vector3 for position
const botSpawns=[];
const BOT_CENTER_Y=3.9;
// Keep roughly the original total bot count while spreading them across five floors.
const centralBotCells=[];for(let y=4;y<MAP_SIZE_Y-4;y++)for(let x=4;x<MAP_SIZE_X-4;x++){const d=Math.hypot(x-MAP_SIZE_X/2,y-MAP_SIZE_Y/2);if(MAP[y][x]===0&&!yardContainerAt(x,y)&&d>9&&d<24)centralBotCells.push([x,y])}
const sharedBotCell=centralBotCells.reduce((best,cell)=>Math.hypot(cell[0]-(MAP_SIZE_X/2+16),cell[1]-MAP_SIZE_Y/2)<Math.hypot(best[0]-(MAP_SIZE_X/2+16),best[1]-MAP_SIZE_Y/2)?cell:best);
for(const floorY of FLOOR_LEVELS)for(let i=0;i<5;i++){
    const [x,y]=sharedBotCell;
    botSpawns.push({position:new THREE.Vector3(x*2+1,BOT_CENTER_Y+floorY,y*2+1),floorY});
}

        // --- Player state ---
        // All positions are now in map units (will be multiplied by 2 for world coords)
        const player = {
            x: 1.5,
            y: 1.5,
            dir: 0.8, // yaw
            z: 0,     // vertical offset for jump
            floorY: SPAWN_FLOOR_Y,
            zVel: 0,
            isJumping: false,
            speed: 0.20, // ground pace is deliberately slower than a chasing bot
            jumpSpeed: 0.24, // bunny hopping matches a bot's maximum chase speed
            rotSpeed: 0.0025,
            sensitivity: 1.0,
            pitch: 0, // vertical look (up/down)
            roll: 0
        };

        const keys = {};
        const DEFAULT_BINDINGS={forward:'w',back:'s',left:'a',right:'d',lookLeft:'arrowleft',lookRight:'arrowright',lookUp:'arrowup',lookDown:'arrowdown',jump:' ',pointer:'control'};
        let keyBindings={...DEFAULT_BINDINGS,...JSON.parse(localStorage.getItem('nicos-keybinds')||'{}')};
        const bindingLabels={forward:'FORWARD',back:'BACK',left:'LEFT',right:'RIGHT',lookLeft:'LOOK LEFT',lookRight:'LOOK RIGHT',lookUp:'LOOK UP',lookDown:'LOOK DOWN',jump:'JUMP',pointer:'MOUSE LOCK'};
        const keyName=key=>key===' '?'SPACE':key.startsWith('arrow')?key.replace('arrow','').toUpperCase():key.toUpperCase();
        function saveBindings(){localStorage.setItem('nicos-keybinds',JSON.stringify(keyBindings))}
        function renderKeybinds(){
            const list=document.getElementById('keybind-list');list.replaceChildren();
            Object.keys(bindingLabels).forEach(action=>{const row=document.createElement('div');row.className='keybind-row';const label=document.createElement('span');label.textContent=bindingLabels[action];const button=document.createElement('button');button.textContent=keyName(keyBindings[action]);button.onclick=()=>{button.textContent='PRESS KEY';button.classList.add('listening');const capture=event=>{event.preventDefault();event.stopImmediatePropagation();keyBindings[action]=event.key.toLowerCase();saveBindings();button.textContent=keyName(keyBindings[action]);button.classList.remove('listening')};addEventListener('keydown',capture,{once:true,capture:true})};row.append(label,button);list.append(row)});
        }
        let isLocked = false;
        const nativeMouseHandler=window.webkit?.messageHandlers?.rodSpaceControls;
        const hasNativeMouse=Boolean(window.__rodSpaceMacApp&&nativeMouseHandler);
        function setNicoMouseLock(enabled) {
            if(!enabled) {
                isLocked=false;
                if(hasNativeMouse)nativeMouseHandler.postMessage({type:'mouseLock',enabled:false});
                else if(document.pointerLockElement===canvas)document.exitPointerLock?.();
                document.body.classList.remove('nico-mouse-locked');
                return;
            }
            if(!gameStarted || isGameOver || document.hidden) return;
            if(hasNativeMouse) {
                isLocked=true;
                nativeMouseHandler.postMessage({type:'mouseLock',enabled:true});
                document.body.classList.add('nico-mouse-locked');
            } else {
                canvas.requestPointerLock?.().catch?.(()=>setNicoMouseLock(false));
            }
        }
        // The macOS wrapper reports relative movements while its cursor is decoupled.
        // A WKWebView pointerLock request alone does not reliably work on macOS.
        window.__rodSpaceReleaseMouse=()=>setNicoMouseLock(false);
        window.__rodSpaceNativeMouse={move(dx,dy){
            if(!hasNativeMouse||!isLocked||!gameStarted||isGameOver)return;
            applyNicoLook(dx,dy);
        }};
        let gameTimer = 0;
        let roundEndsAt=Infinity;
        const timerDisplay = document.getElementById('timer-display');
        const skipCountdown=document.getElementById('skip-countdown');
        function formatClock(ms){const total=Math.max(0,Math.ceil(ms/1000));return `${Math.floor(total/60)}:${String(total%60).padStart(2,'0')}`}

        // --- Three.js Setup ---
        let renderer, scene, camera, controls;
        let wallGroup, floorMesh;
let bots = [];
let screenWidth, screenHeight;
let botReleaseAt=Infinity;
let invulnerableUntil=0;
let respawnSpawns=[];
const MOBILE_RENDERER=window.matchMedia('(pointer:coarse)').matches||Math.min(innerWidth,innerHeight)<700;
let netRole='solo',roomSession=null,localPeerId=null,lastNetSend=0,roomsWatching=false,joiningLAN=false,homeSpectating=false,publicHostTimer=0,wsClient=null,wsLastPing=0;
const lobbyPlayers=new Map();
const skipVotes=new Set();let skipVoteSent=false,skipVoteCount=0,skipVoteRequired=1;
const remotePlayers=new Map();
let webWeaversAvatarTemplate=null;
function createWebWeaversAvatar(){
    if(!webWeaversAvatarTemplate)return null;
    const avatar=webWeaversAvatarTemplate.clone(true);
    avatar.scale.setScalar(.5);avatar.rotation.y=Math.PI;
    avatar.traverse(node=>{if(node.isMesh){node.castShadow=false;node.receiveShadow=false;}});
    return avatar;
}
new THREE.GLTFLoader().load('./assets/models/web-weavers-r15.glb',gltf=>{
    webWeaversAvatarTemplate=gltf.scene;
    remotePlayers.forEach(remote=>{
        const avatar=createWebWeaversAvatar();if(!avatar)return;
        remote.mesh.removeFromParent();remote.mesh=avatar;remote.usesAvatar=true;scene.add(avatar);
    });
},undefined,error=>console.warn('Web Weavers player model unavailable; using simple multiplayer markers.',error));

function connectedPlayerCount(){return netRole==='host'&&roomSession?1+roomSession.lan.guests.filter(guest=>guest.channel?.readyState==='open').length:1}
function updateSkipButton(){
    const waiting=performance.now()<botReleaseAt;skipCountdown.style.display=waiting?'block':'none';
    if(!waiting)return;
    if(netRole==='solo'){skipCountdown.textContent='SKIP';skipCountdown.disabled=false;return}
    const total=netRole==='host'?connectedPlayerCount():Math.max(1,Math.ceil(skipVoteRequired/.75));
    const required=netRole==='host'?Math.ceil(total*.75):skipVoteRequired;
    const votes=netRole==='host'?Array.from(skipVotes).filter(id=>id==='host'||roomSession?.lan.guests.some(guest=>guest.meta.id===id&&guest.channel?.readyState==='open')).length:skipVoteCount;
    skipCountdown.textContent=`${skipVoteSent?'VOTED':'VOTE TO SKIP'} · ${votes}/${required}`;skipCountdown.disabled=skipVoteSent;
}
function releaseBotsEarly(){if(performance.now()>=botReleaseAt)return;botReleaseAt=performance.now();roundEndsAt=botReleaseAt+180000;updateSkipButton()}
function checkSkipVote(){if(netRole!=='host')return;skipVoteRequired=Math.ceil(connectedPlayerCount()*.75);skipVoteCount=Array.from(skipVotes).filter(id=>id==='host'||roomSession.lan.guests.some(guest=>guest.meta.id===id&&guest.channel?.readyState==='open')).length;if(skipVoteCount>=skipVoteRequired)releaseBotsEarly();updateSkipButton()}

function ensureRemotePlayer(id,name='Player'){
    let remote=remotePlayers.get(id);if(remote)return remote;
    const material=new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL(Math.random(),.72,.55)});
    const avatar=createWebWeaversAvatar();
    const mesh=avatar||new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,1.8,10),material);mesh.position.y=1;scene.add(mesh);
    remote={id,name,x:0,y:0,floorY:0,dir:0,alive:true,mesh,usesAvatar:Boolean(avatar)};remotePlayers.set(id,remote);return remote;
}
function applyPlayerPacket(id,data,name){
    const remote=ensureRemotePlayer(id,name),moved=Math.hypot((data.x||0)-(remote.goalX??remote.x??0),(data.y||0)-(remote.goalY??remote.y??0));Object.assign(remote,{goalX:data.x,goalY:data.y,goalFloorY:data.floorY||0,goalDir:data.dir||0,alive:data.alive!==false,moving:moved>.008,animPhase:(remote.animPhase||0)+moved*8});
    if(remote.goalX===undefined){remote.mesh.position.set(data.x*2+1,(data.floorY||0)+(remote.usesAvatar?0:1),data.y*2+1);remote.mesh.rotation.y=(data.dir||0)+(remote.usesAvatar?Math.PI:0)}
    remote.mesh.visible=remote.alive;
}
function networkTick(now){
    if(netRole==='solo'||!roomSession||now-lastNetSend<80)return;lastNetSend=now;
    const state={x:player.x,y:player.y,floorY:player.floorY,dir:player.dir,alive:!isGameOver&&!homeSpectating&&!mapBallot.active};
    if(wsClient){wsClient.sendState(state);if(now-wsLastPing>3000){wsLastPing=now;wsClient.ping()}return}
    if(netRole==='host'){
        checkSkipVote();roomSession.lan.broadcast('world',{players:[{id:'host',name:document.getElementById('player-name').value||'Host',...state},...Array.from(remotePlayers.values()).map(p=>({id:p.id,name:p.name,x:p.x,y:p.y,floorY:p.floorY,dir:p.dir,alive:p.alive}))],bots:bots.map(bot=>({x:bot.mesh.position.x,z:bot.mesh.position.z,vx:bot.vx,vz:bot.vz,targetId:bot.targetId,floorY:bot.floorY})),releaseIn:Math.max(0,botReleaseAt-now),roundIn:Math.max(0,roundEndsAt-now),skipVotes:skipVoteCount,skipRequired:skipVoteRequired});
    }else roomSession.client.send('player',state);
}
function wireHostRoom(session){
    session.lan.on('message',({peer,data})=>{if(data.type==='lobby-hello'){lobbyPlayers.set(peer.meta.id,data.payload.name||peer.meta.name||'Player');broadcastLobby()}else if(data.type==='player')applyPlayerPacket(peer.meta.id,data.payload,peer.meta.name);else if(data.type==='skip-vote'&&performance.now()<botReleaseAt){skipVotes.add(peer.meta.id);checkSkipVote()}else if(data.type==='map-vote'&&mapBallot.active&&mapBallot.choices.includes(data.payload.id)){mapBallot.votes.set(peer.meta.id,data.payload.id)}});
    session.lan.on('open',peer=>{lobbyPlayers.set(peer.meta.id,peer.meta.name||'Player');broadcastLobby();if(gameStarted)session.lan.send(peer,'start',{})});
    session.lan.on('close',peer=>{remotePlayers.get(peer.meta.id)?.mesh.removeFromParent();remotePlayers.delete(peer.meta.id);lobbyPlayers.delete(peer.meta.id);skipVotes.delete(peer.meta.id);broadcastLobby();checkSkipVote()});
}
function wireGuestRoom(session){
    session.client.on('message',({data})=>{if(data.type==='lobby'){renderWaitingPlayers(data.payload.players);return}if(data.type==='start'){startGame();return}
        if(data.type==='map-vote-start'){beginMapBallot(data.payload.choices,data.payload.deadline);return}
        if(data.type==='next-map'){moveToNextMap(data.payload.id);return}
        if(data.type!=='world')return;const world=data.payload;botReleaseAt=performance.now()+world.releaseIn;roundEndsAt=performance.now()+world.roundIn;
        skipVoteCount=world.skipVotes||0;skipVoteRequired=world.skipRequired||1;updateSkipButton();
        world.players.filter(p=>p.id!=='host').forEach(p=>{if(p.id!==localPeerId)applyPlayerPacket(p.id,p,p.name)});
        const host=world.players.find(p=>p.id==='host');if(host)applyPlayerPacket('host',host,host.name);
        world.bots.forEach((state,i)=>{const bot=bots[i];if(!bot)return;bot.mesh.position.x=state.x*2+1;bot.mesh.position.z=state.y*2+1;bot.backing.position.x=bot.mesh.position.x;bot.backing.position.z=bot.mesh.position.z;bot.vx=0;bot.vz=0;bot.targetId=state.targetId;bot.floorY=state.floorY||0;bot.mesh.position.y=BOT_CENTER_Y+bot.floorY;bot.backing.position.y=BOT_CENTER_Y+bot.floorY;if(bot.label)bot.label.position.y=.55+bot.floorY;});
    });
    session.client.on('message',({data})=>{if(data.type==='death'&&data.payload.id===localPeerId)showGameOverOverlay();});
    session.client.on('close',()=>{
        if(sessionStorage.getItem('nicos-session-role')!=='guest')return;
        if(roomSession!==session)return;
        roomSession=null;joiningLAN=false;
        if(sessionStorage.getItem('nicos-multiplayer-mode')==='public')sessionStorage.setItem('nicos-public-match','1');
        lobbyStatus('Connection interrupted. Reconnecting to the room…');
        // The Firestore watcher from setupRooms stays active and joins the
        // replacement host advertisement once it becomes available.
        if(!roomsWatching)setupRooms();
    });
}

        // --- Lighting ---
        let ambientLight, dirLight;

        function initThree() {
            scene = new THREE.Scene();
            const skyColor=MAP_ID==='manhattan'?0x82cff5:MAP_ID==='training'?0xb9d9ea:IS_DOCKS?0x7894a6:0x15171a;
            scene.background = new THREE.Color(skyColor);
            scene.fog = new THREE.Fog(skyColor, 55, MOBILE_RENDERER?150:205);

            // Camera
            camera = new THREE.PerspectiveCamera(95, window.innerWidth / window.innerHeight, 0.1, MOBILE_RENDERER?190:280);
            camera.position.set(player.x, 1.6, player.y); // y=eye height
            camera.rotation.order = 'YXZ';

            // Renderer
            renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference:'high-performance' });
            // High-DPI phone screens were rendering several times more pixels than
            // the display needs during play. Keep desktop sharp and mobile stable.
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, MOBILE_RENDERER?.8:1.5));
            const outdoor=!IS_GARAGE;
            renderer.setClearColor(MAP_ID==='tokyo'?0x111b2b:MAP_ID==='manhattan'?0x7fc8ef:outdoor?0x7894a6:0x15171a);
            renderer.setSize(window.innerWidth, window.innerHeight);

            // Lighting
            ambientLight = new THREE.AmbientLight(outdoor?0xe8f2ff:0xd7deea, outdoor?0.88:0.62);
            scene.add(ambientLight);
            dirLight = new THREE.DirectionalLight(0xffffff, outdoor?0.72:0.18);
            dirLight.position.set(0, 10, 0);
            scene.add(dirLight);

            // Floor (scaled 2x: each map unit is 2x2 world units)
            const expandedTokyoWorld=MAP_ID==='tokyo',floorWidth=(expandedTokyoWorld?MAP_SIZE_X+100:MAP_SIZE_X)*2,floorDepth=(expandedTokyoWorld?MAP_SIZE_Y+100:MAP_SIZE_Y)*2;
            const floorGeo = new THREE.PlaneGeometry(floorWidth,floorDepth);
            const makeConcreteTexture=(base,lines=false)=>{
                const tile=document.createElement('canvas');tile.width=tile.height=256;const ctx=tile.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,256,256);
                const image=ctx.getImageData(0,0,256,256);for(let i=0;i<image.data.length;i+=4){const grain=(Math.random()-.5)*22;image.data[i]+=grain;image.data[i+1]+=grain;image.data[i+2]+=grain;}ctx.putImageData(image,0,0);
                if(lines){ctx.strokeStyle='rgba(10,12,15,.28)';ctx.lineWidth=3;ctx.strokeRect(1.5,1.5,253,253);ctx.beginPath();ctx.moveTo(0,128);ctx.lineTo(256,128);ctx.stroke()}
                const texture=new THREE.CanvasTexture(tile);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(MAP_SIZE_X/7,MAP_SIZE_Y/7);texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return texture;
            };
            // Tileable, procedural surface textures (offline and reusable).
            const patternTexture=(kind,base)=>{
                const tile=document.createElement('canvas');tile.width=tile.height=256;
                const c=tile.getContext('2d');c.fillStyle=base;c.fillRect(0,0,256,256);
                let seed=kind.length*871782911+37;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
                for(let i=0;i<1200;i++){c.fillStyle='rgba(200,205,212,.06)';c.fillRect(rand()*256,rand()*256,1+rand()*3,1+rand()*3)}
                c.strokeStyle='rgba(20,24,29,.3)';c.lineWidth=2;
                const grid=kind==='pavement'?64:kind==='concrete'?128:kind==='brick'?32:256;
                if(kind==='brick'){
                    for(let row=0;row<8;row++){
                        const y=row*32;c.beginPath();c.moveTo(0,y);c.lineTo(256,y);c.stroke();
                        for(let x=-64;x<320;x+=64){const xx=x+(row%2)*32;c.beginPath();c.moveTo(xx,y);c.lineTo(xx,y+32);c.stroke()}
                    }
                }else if(kind==='container'){
                    c.lineWidth=3;for(let x=12;x<256;x+=19){c.beginPath();c.moveTo(x,0);c.lineTo(x,256);c.stroke()}
                }else if(kind!=='asphalt'){
                    for(let v=0;v<256;v+=grid){
                        c.beginPath();c.moveTo(v,0);c.lineTo(v,256);c.stroke();
                        c.beginPath();c.moveTo(0,v);c.lineTo(256,v);c.stroke()
                    }
                }
                const texture=new THREE.CanvasTexture(tile);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
                texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
                return texture;
            };
            const asphaltTexture=patternTexture('asphalt','#343a41'),
                  pavingTexture=patternTexture('pavement','#757978'),
                  concreteTexture=patternTexture('concrete','#777b80'),
                  masonryTexture=patternTexture('brick','#85756b'),
                  containerTexture=patternTexture('container','#c7ced3');
            const groundBase=MAP_ID==='training'?'#ddd9cd':MAP_ID==='tokyo'?'#596069':MAP_ID==='manhattan'?'#3d3f46':IS_DOCKS?'#41484e':'#30343a';
            const floorMat = new THREE.MeshPhongMaterial({map:IS_GARAGE?makeConcreteTexture(groundBase,true):IS_DOCKS?concreteTexture:MAP_ID==='training'?pavingTexture:asphaltTexture,color:IS_GARAGE?0xb8bcc1:0xcbd0d3,shininess:7});
            floorMat.map.repeat.set(MAP_SIZE_X/7,MAP_SIZE_Y/7);
            floorMesh = new THREE.Mesh(floorGeo, floorMat);
            floorMesh.rotation.x = -Math.PI / 2;
            floorMesh.position.set(MAP_SIZE_X, 0, MAP_SIZE_Y);
            scene.add(floorMesh);

            if(MAP_ID==='manhattan'){
                const lotMat=new THREE.MeshPhongMaterial({map:pavingTexture,color:0xbfc1c3,shininess:2}),parkMat=new THREE.MeshPhongMaterial({color:0x587747,shininess:2}),pathMat=new THREE.MeshBasicMaterial({color:0xb7aa8e});
                // Copied from Web Weavers: the sixth-power island outline and its
                // shore replace Nico's rectangular substitute at the exact source size.
                const makeIslandShape=(rx,rz)=>{const shape=new THREE.Shape(),power=2/6;for(let i=0;i<=128;i++){const t=i/128*Math.PI*2,c=Math.cos(t),s=Math.sin(t),x=rx*Math.sign(c)*Math.pow(Math.abs(c),power),z=rz*Math.sign(s)*Math.pow(Math.abs(s),power);if(i===0)shape.moveTo(x,z);else shape.lineTo(x,z)}shape.closePath();return shape};
                const ocean=new THREE.Mesh(new THREE.PlaneGeometry(1800,1800),new THREE.MeshPhongMaterial({color:0x073a59,shininess:70}));ocean.rotation.x=-Math.PI/2;ocean.position.set(MAP_SIZE_X,-3.2,MAP_SIZE_Y);scene.add(ocean);
                const shore=new THREE.Mesh(new THREE.ShapeGeometry(makeIslandShape(435,445)),new THREE.MeshPhongMaterial({color:0xb9c3c5}));shore.rotation.x=-Math.PI/2;shore.position.set(MAP_SIZE_X,-.18,MAP_SIZE_Y);scene.add(shore);
                const island=new THREE.Mesh(new THREE.ShapeGeometry(makeIslandShape(426,436)),new THREE.MeshPhongMaterial({color:0x3d3f46,shininess:2}));island.rotation.x=-Math.PI/2;island.position.set(MAP_SIZE_X,.005,MAP_SIZE_Y);scene.add(island);
                for(const lot of SOURCE_LOTS){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(lot.w*2,lot.d*2),lotMat);mesh.rotation.x=-Math.PI/2;mesh.position.set((lot.x+lot.w/2)*2+1,.025,(lot.y+lot.d/2)*2+1);scene.add(mesh)}
                for(const park of SOURCE_PARKS){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(park.w*2,park.d*2),parkMat);mesh.rotation.x=-Math.PI/2;mesh.position.set((park.x+park.w/2)*2+1,.045,(park.y+park.d/2)*2+1);scene.add(mesh);for(const horizontal of [true,false]){const path=new THREE.Mesh(new THREE.PlaneGeometry(horizontal?park.w*1.9:1.6,horizontal?1.6:park.d*1.9),pathMat);path.rotation.x=-Math.PI/2;path.position.copy(mesh.position);path.position.y=.055;scene.add(path)}}
                const trunkMat=new THREE.MeshPhongMaterial({color:0x5b3c2c}),leafMat=new THREE.MeshPhongMaterial({color:0x4c874d});for(const tree of SOURCE_TREES){const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.38,.52,4.4,6),trunkMat);trunk.position.set(tree.x*2+1,2.2,tree.y*2+1);scene.add(trunk);const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(2.8*tree.s,1),leafMat);crown.scale.y=.85;crown.position.set(tree.x*2+1,5.3,tree.y*2+1);scene.add(crown)}
                // Diagonal shortcut removed: it visually cut through solid buildings
                // while collision still treated them as solid. Streets now follow lots.
                const sidewalkEdgeMat=new THREE.MeshPhongMaterial({color:0xa4a8a4,shininess:2});
                const curbMat=new THREE.MeshPhongMaterial({color:0x646c6d,shininess:2});
                const curbGeo=new THREE.BoxGeometry(1,1,1);
                const curbs=[];
                for(const lot of SOURCE_LOTS){
                    const x=(lot.x+lot.w/2)*2+1,z=(lot.y+lot.d/2)*2+1,
                          w=lot.w*2,d=lot.d*2;
                    curbs.push([x-w/2,.10,z,.32,.20,d]);
                    curbs.push([x+w/2,.10,z,.32,.20,d]);
                    curbs.push([x,.10,z-d/2,w,.20,.32]);
                    curbs.push([x,.10,z+d/2,w,.20,.32]);
                }
                const curbBatch=new THREE.InstancedMesh(curbGeo,curbMat,curbs.length),
                      curbMatrix=new THREE.Matrix4();
                curbs.forEach(([x,y,z,w,h,d],i)=>{
                    curbMatrix.compose(new THREE.Vector3(x,y,z),new THREE.Quaternion(),new THREE.Vector3(w,h,d));
                    curbBatch.setMatrixAt(i,curbMatrix);
                });
                curbBatch.instanceMatrix.needsUpdate=true;scene.add(curbBatch);
            }
            if(MAP_ID==='tokyo'){
                const roadMat=new THREE.MeshPhongMaterial({map:asphaltTexture,color:0xb7bec4,shininess:2}),roadWidth=16.4,centres=Array.from({length:15},(_,i)=>MAP_SIZE_X+(i-7)*60);
                for(const center of centres){const horizontal=new THREE.Mesh(new THREE.PlaneGeometry(MAP_SIZE_X*2,roadWidth),roadMat);horizontal.rotation.x=-Math.PI/2;horizontal.position.set(MAP_SIZE_X,.04,center);scene.add(horizontal);const vertical=new THREE.Mesh(new THREE.PlaneGeometry(roadWidth,MAP_SIZE_Y*2),roadMat);vertical.rotation.x=-Math.PI/2;vertical.position.set(center,.041,MAP_SIZE_Y);scene.add(vertical)}
                const outerRoad=new THREE.Mesh(new THREE.RingGeometry(438.8,455.2,192),roadMat);outerRoad.rotation.x=-Math.PI/2;outerRoad.position.set(MAP_SIZE_X,.045,MAP_SIZE_Y);scene.add(outerRoad);
                const centreRoad=new THREE.Mesh(new THREE.RingGeometry(38,52,96),roadMat);centreRoad.rotation.x=-Math.PI/2;centreRoad.position.set(MAP_SIZE_X,.046,MAP_SIZE_Y);scene.add(centreRoad);
                // Tokyo Drift's outer sakura belt, four hill paths and torii shrines.
                const grassMat=new THREE.MeshPhongMaterial({color:0x344c3c,shininess:2}),barkMat=new THREE.MeshPhongMaterial({color:0x594134}),stoneMat=new THREE.MeshPhongMaterial({color:0x9c9c90}),redMat=new THREE.MeshPhongMaterial({color:0xd44424}),darkMat=new THREE.MeshPhongMaterial({color:0x26303c}),petalMat=new THREE.MeshPhongMaterial({color:0xeebbc9});
                for(const park of SOURCE_PARKS.filter(p=>p.kind==='tokyo')){const base=new THREE.Mesh(new THREE.BoxGeometry(park.w*2,.3,park.d*2),grassMat);base.position.set((park.x+park.w/2)*2+1,.15,(park.y+park.d/2)*2+1);scene.add(base);for(const horizontal of [true,false]){const path=new THREE.Mesh(new THREE.BoxGeometry(horizontal?park.w*1.9:1.5,.04,horizontal?1.5:park.d*1.9),stoneMat);path.position.set(base.position.x,.34,base.position.z);scene.add(path)}}
                const grove=new THREE.Mesh(new THREE.RingGeometry(464,568,192),grassMat);grove.rotation.x=-Math.PI/2;grove.position.set(MAP_SIZE_X,.025,MAP_SIZE_Y);scene.add(grove);
                const treeCount=340,trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.24,.42,4.7,6),barkMat,treeCount),crowns=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),petalMat,treeCount*3),matrix=new THREE.Matrix4();let treeSeed=9347,crownIndex=0;
                const treeRandom=()=>{treeSeed=(Math.imul(treeSeed,1664525)+1013904223)>>>0;return treeSeed/4294967296};
                for(let i=0;i<treeCount;i++){const angle=i/treeCount*Math.PI*2+treeRandom()*.04,radius=477+treeRandom()*90,size=1.2+treeRandom()*1.5,x=MAP_SIZE_X+Math.cos(angle)*radius,z=MAP_SIZE_Y+Math.sin(angle)*radius;matrix.compose(new THREE.Vector3(x,2.35*size,z),new THREE.Quaternion(),new THREE.Vector3(size,size,size));trunks.setMatrixAt(i,matrix);for(let canopy=0;canopy<3;canopy++){matrix.compose(new THREE.Vector3(x+(canopy-1)*1.5*size,(5.1+(canopy===1?.7:0))*size,z+(canopy%2?1:-.6)*size),new THREE.Quaternion(),new THREE.Vector3(2.7*size,1.8*size,2.3*size));crowns.setMatrixAt(crownIndex++,matrix)}}
                trunks.instanceMatrix.needsUpdate=true;crowns.instanceMatrix.needsUpdate=true;scene.add(trunks,crowns);
                const rail=new THREE.Mesh(new THREE.TorusGeometry(464,.5,6,192),stoneMat);rail.rotation.x=Math.PI/2;rail.position.set(MAP_SIZE_X,1,MAP_SIZE_Y);scene.add(rail);
                for(let i=0;i<4;i++){
                    const angle=Math.PI/4+i*Math.PI/2,cos=Math.cos(angle),sin=Math.sin(angle),gateRadius=482,hillRadius=54,hillCentre=511;
                    const hill=new THREE.Mesh(new THREE.SphereGeometry(1,24,12),grassMat);hill.scale.set(hillRadius,13,hillRadius);hill.position.set(MAP_SIZE_X+cos*hillCentre,-6,MAP_SIZE_Y+sin*hillCentre);scene.add(hill);
                    const path=new THREE.Mesh(new THREE.BoxGeometry(5,.16,110),stoneMat);path.position.set(MAP_SIZE_X+cos*504,.1,MAP_SIZE_Y+sin*504);path.rotation.y=angle;scene.add(path);
                    const gate=new THREE.Group();gate.position.set(MAP_SIZE_X+cos*gateRadius,0,MAP_SIZE_Y+sin*gateRadius);gate.rotation.y=-angle;scene.add(gate);
                    for(const side of [-1,1]){const post=new THREE.Mesh(new THREE.CylinderGeometry(.42,.62,10,10),redMat);post.position.set(side*5,5,0);gate.add(post);const foot=new THREE.Mesh(new THREE.CylinderGeometry(.7,.8,1.5,10),stoneMat);foot.position.set(side*5,.75,0);gate.add(foot)}
                    const top=new THREE.Mesh(new THREE.BoxGeometry(14,.9,1.5),darkMat);top.position.y=10;gate.add(top);const beam=new THREE.Mesh(new THREE.BoxGeometry(12,.65,.9),redMat);beam.position.y=8;gate.add(beam);
                }
            }
            if(MAP_ID==='training'){
                const road=new THREE.Mesh(new THREE.RingGeometry(428,450,256),new THREE.MeshPhongMaterial({map:asphaltTexture,color:0xc2c4c6,shininess:2}));road.rotation.x=-Math.PI/2;road.position.set(MAP_SIZE_X,.045,MAP_SIZE_Y);scene.add(road);
                const positions=[],colors=[];for(const [inner,outer] of [[426,428],[450,452]])for(let i=0;i<256;i++){const a=i/256*Math.PI*2,b=(i+1)/256*Math.PI*2,color=new THREE.Color(i%2?0xf4efe5:0xc92f32);for(const [radius,angle] of [[inner,a],[outer,a],[outer,b],[inner,a],[outer,b],[inner,b]]){positions.push(MAP_SIZE_X+Math.cos(angle)*radius,.075,MAP_SIZE_Y+Math.sin(angle)*radius);colors.push(color.r,color.g,color.b)}}
                const kerbGeometry=new THREE.BufferGeometry();kerbGeometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));kerbGeometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));kerbGeometry.computeVertexNormals();scene.add(new THREE.Mesh(kerbGeometry,new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide})));
                const shedMats=[0x74878d,0xa77e5c,0x829172].map(color=>new THREE.MeshPhongMaterial({color})),stone=new THREE.MeshPhongMaterial({color:0x9c9c90});for(let i=0;i<12;i++){const angle=i/12*Math.PI*2,station=new THREE.Group();station.position.set(MAP_SIZE_X+Math.cos(angle)*495,0,MAP_SIZE_Y+Math.sin(angle)*495);station.rotation.y=-angle;const shed=new THREE.Mesh(new THREE.BoxGeometry(12,5,8),shedMats[i%3]);shed.position.y=2.5;station.add(shed);const roof=new THREE.Mesh(new THREE.BoxGeometry(12.5,.36,8.5),stone);roof.position.y=5.2;station.add(roof);scene.add(station)}
            }

            // Small instanced environmental details instead of large plain colour
            // planes. They sit flush with roads and do not change collision.
            if(MAP_ID==='manhattan'||MAP_ID==='tokyo'||MAP_ID==='training'){
                const lineMat=new THREE.MeshBasicMaterial({color:MAP_ID==='tokyo'?0xe8dfb3:0xf1e6cc});
                const whiteMat=new THREE.MeshBasicMaterial({color:0xe6e9e5});
                const lineGeo=new THREE.BoxGeometry(1,.018,1),lines=[];
                if(MAP_ID==='tokyo'){
                    for(let i=0;i<15;i++){
                        const center=MAP_SIZE_X+(i-7)*60;
                        for(let p=16;p<MAP_SIZE_X*2-14;p+=23){
                            lines.push([p,.10,center,9,.16]);
                            lines.push([center,.10,p,.16,9]);
                        }
                    }
                }else if(MAP_ID==='manhattan'){
                    // Road axes come directly from the original 92x64 block pitch.
                    // Previously decorative stripes were scattered on sidewalks.
                    const verticalRoads=Array.from({length:7},(_,i)=>92*(i+1)),
                          horizontalRoads=Array.from({length:11},(_,i)=>64*(i+1));
                    for(const x of verticalRoads)for(let z=10;z<MAP_SIZE_Y*2-10;z+=17){
                        if(horizontalRoads.some(road=>Math.abs(z-road)<16))continue;
                        lines.push([x,.085,z,.20,7.5]);
                    }
                    for(const z of horizontalRoads)for(let x=10;x<MAP_SIZE_X*2-10;x+=17){
                        if(verticalRoads.some(road=>Math.abs(x-road)<18))continue;
                        lines.push([x,.085,z,7.5,.20]);
                    }
                }else{
                    for(let i=0;i<180;i++){
                        const theta=i/180*Math.PI*2;
                        const r=438;
                        lines.push([MAP_SIZE_X+Math.cos(theta)*r,.11,MAP_SIZE_Y+Math.sin(theta)*r,1.2,2.5,theta]);
                    }
                }
                const paint=new THREE.InstancedMesh(lineGeo,lineMat,lines.length);
                const m=new THREE.Matrix4(),q=new THREE.Quaternion(),axis=new THREE.Vector3(0,1,0);
                lines.forEach(([x,y,z,w,d,angle],i)=>{
                    q.setFromAxisAngle(axis,angle||0);
                    m.compose(new THREE.Vector3(x,y,z),q,new THREE.Vector3(w,1,d));
                    paint.setMatrixAt(i,m);
                });
                paint.instanceMatrix.needsUpdate=true;scene.add(paint);
                // Concrete pedestrian crossings make Tokyo intersections feel
                // like streets rather than a uniformly coloured grid.
                if(MAP_ID==='tokyo'){
                    const crossings=[],crossing=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.025,1),whiteMat,12*12*2);
                    for(let ix=1;ix<13;ix++)for(let iz=1;iz<13;iz++)for(let stripe=0;stripe<2;stripe++){
                        const cx=MAP_SIZE_X+(ix-7)*60,cz=MAP_SIZE_Y+(iz-7)*60;
                        crossings.push([cx-12+stripe*3,.12,cz-14,1.8,5.5]);
                    }
                    crossings.forEach(([x,y,z,w,d],i)=>{
                        m.compose(new THREE.Vector3(x,y,z),new THREE.Quaternion(),new THREE.Vector3(w,1,d));
                        crossing.setMatrixAt(i,m)
                    });
                    crossing.instanceMatrix.needsUpdate=true;scene.add(crossing);
                }
            }
            if(IS_DOCKS){
                // Repeated hazard stripes and load-bay outlines unify the port's
                // industrial look without adding geometry to the collision grid.
                const stripeMat=new THREE.MeshBasicMaterial({color:0xe6ca69}),
                      stripeGeo=new THREE.BoxGeometry(2.5,.022,.22),positions=[];
                for(const x of [22,64,106,148,190,232,274,316])
                    for(let z=16;z<MAP_SIZE_Y*2-18;z+=18)positions.push([x,.082,z]);
                const stripes=new THREE.InstancedMesh(stripeGeo,stripeMat,positions.length),m=new THREE.Matrix4();
                positions.forEach(([x,y,z],i)=>{m.makeTranslation(x,y,z);stripes.setMatrixAt(i,m)});
                stripes.instanceMatrix.needsUpdate=true;scene.add(stripes);
            }

            // Room dividers are continuous masonry walls; support columns are separate 1x1 posts.
            wallGroup = new THREE.Group();
            const wallTexture = masonryTexture;
            wallTexture.wrapS=wallTexture.wrapT=THREE.RepeatWrapping;wallTexture.repeat.set(1,1);
            const brickMaterial=(repeatX,repeatY)=>{const map=wallTexture.clone();map.needsUpdate=true;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(repeatX,repeatY);return new THREE.MeshPhongMaterial({map,color:0x8f949a,shininess:3})};
            const wallGeo = new THREE.BoxGeometry(2, BUILDING_HEIGHT, 2);
            const wallSideBrick=brickMaterial(.5,BUILDING_HEIGHT/3),wallTopBrick=brickMaterial(.5,.5);
            const wallMaterials=[wallSideBrick,wallSideBrick,wallTopBrick,wallTopBrick,wallSideBrick,wallSideBrick];
            let wallCount=0,pillarCount=0;for(let y=0;y<MAP_SIZE_Y;y++)for(let x=0;x<MAP_SIZE_X;x++){if((IS_GARAGE||IS_DOCKS)&&MAP[y][x]===1)wallCount++;else if(MAP[y][x]===2)pillarCount++}
            const walls=new THREE.InstancedMesh(wallGeo,wallMaterials,wallCount),pillars=new THREE.InstancedMesh(wallGeo,wallMaterials,pillarCount);
            const transform=new THREE.Matrix4();let wallIndex=0,pillarIndex=0;
            // Player/map coordinates convert to world coordinates with +1, so
            // cell x occupies world 2x+1..2x+3 and is centred at 2x+2.
            for(let y=0;y<MAP_SIZE_Y;y++)for(let x=0;x<MAP_SIZE_X;x++)if(((IS_GARAGE||IS_DOCKS)&&MAP[y][x]===1)||MAP[y][x]===2){transform.makeTranslation((x+1)*2,BUILDING_HEIGHT/2,(y+1)*2);if(MAP[y][x]===1)walls.setMatrixAt(wallIndex++,transform);else pillars.setMatrixAt(pillarIndex++,transform)}
            walls.instanceMatrix.needsUpdate=true;pillars.instanceMatrix.needsUpdate=true;wallGroup.add(walls,pillars);scene.add(wallGroup);

            // Short, floor-specific partitions turn each storey into a different
            // small maze while keeping sightlines and multiple escape routes.
            // One short masonry block per solid partition cell. This matches
            // the exact per-floor collision footprint and clips ramp lanes.
            const totalPartitionCells=FLOOR_WALL_CELLS.reduce((sum,list)=>sum+list.length,0);
            const partitionGeo=new THREE.BoxGeometry(1.1,5.5,1.1);
            const partitions=new THREE.InstancedMesh(partitionGeo,wallMaterials,totalPartitionCells);
            let partitionIndex=0;
            FLOOR_WALL_CELLS.forEach((cells,floor)=>cells.forEach(([x,y])=>{
                transform.makeTranslation(x*2+2,FLOOR_LEVELS[floor]+2.75,y*2+2);
                partitions.setMatrixAt(partitionIndex++,transform);
            }));
            partitions.instanceMatrix.needsUpdate=true;
            scene.add(partitions);

            // Only the upper landing needs an opening. Cutting the complete ramp
            // footprint made the upper floor look like it had large random holes.
            const deckMaterial=new THREE.MeshPhongMaterial({map:makeConcreteTexture('#383c41',true),color:0xb8bcc1,side:THREE.DoubleSide,shininess:5});
            for(let floor=1;floor<FLOOR_COUNT;floor++){
                const deckShape=new THREE.Shape();deckShape.moveTo(-MAP_SIZE_X,-MAP_SIZE_Y);deckShape.lineTo(MAP_SIZE_X,-MAP_SIZE_Y);deckShape.lineTo(MAP_SIZE_X,MAP_SIZE_Y);deckShape.lineTo(-MAP_SIZE_X,MAP_SIZE_Y);deckShape.closePath();
                for(const ramp of RAMPS.filter(r=>r.floor===floor-1)){
                    const riseStart=ramp.reverse?ramp.x1:ramp.x1+(ramp.x2-ramp.x1)*.1,riseEnd=ramp.reverse?ramp.x2-(ramp.x2-ramp.x1)*.1:ramp.x2;
                    const left=Math.min(riseStart,riseEnd)*2+1-MAP_SIZE_X-.06,right=Math.max(riseStart,riseEnd)*2+1-MAP_SIZE_X+.06,near=ramp.y1*2+1-MAP_SIZE_Y-.06,far=ramp.y2*2+1-MAP_SIZE_Y+.06;
                    const opening=new THREE.Path();opening.moveTo(left,near);opening.lineTo(right,near);opening.lineTo(right,far);opening.lineTo(left,far);opening.closePath();deckShape.holes.push(opening);
                }
                const deck=new THREE.Mesh(new THREE.ExtrudeGeometry(deckShape,{depth:.65,bevelEnabled:false}),deckMaterial);deck.rotation.x=Math.PI/2;deck.position.set(MAP_SIZE_X,FLOOR_LEVELS[floor]+.32,MAP_SIZE_Y);scene.add(deck);
            }
            if(IS_GARAGE){
                const ceiling=new THREE.Mesh(new THREE.PlaneGeometry(MAP_SIZE_X*2,MAP_SIZE_Y*2),new THREE.MeshPhongMaterial({map:makeConcreteTexture('#555a61',true),color:0xaeb2b7,side:THREE.DoubleSide,shininess:2}));
                ceiling.rotation.x=Math.PI/2;ceiling.position.set(MAP_SIZE_X,BUILDING_HEIGHT,MAP_SIZE_Y);scene.add(ceiling);
            }

            const rampMaterial=new THREE.MeshPhongMaterial({map:concreteTexture,color:0xd4d6d5,side:THREE.DoubleSide,shininess:4});
            const railMat=new THREE.MeshPhongMaterial({color:0x7f898b,shininess:9});
            const warningMat=new THREE.MeshBasicMaterial({color:0xe5c94f});
            // True slopes meet both floor surfaces. Rotating a horizontal BoxGeometry
            // shortens its projected x-range and leaves floating ramp ends.
            function slopedDeck(x0,x1,z0,z1,y0,y1,thickness,material) {
                const verts=[
                    x0,y0,z0,x1,y1,z0,x1,y1,z1,x0,y0,z1,
                    x0,y0-thickness,z0,x1,y1-thickness,z0,x1,y1-thickness,z1,x0,y0-thickness,z1
                ];
                const triangles=[[0,1,2,0,2,3],[4,6,5,4,7,6],
                    [0,4,5,0,5,1],[3,2,6,3,6,7],[0,3,7,0,7,4],[1,5,6,1,6,2]];
                const positions=[];
                for(const faces of triangles)for(const i of faces)positions.push(...verts.slice(i*3,i*3+3));
                const geometry=new THREE.BufferGeometry();
                geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
                geometry.computeVertexNormals();
                return new THREE.Mesh(geometry,material);
            }
            for(const ramp of RAMPS){
                const baseY=ramp.floor*FLOOR_HEIGHT,
                    x0=ramp.x1*2+1,x1=ramp.x2*2+1,
                    z0=ramp.y1*2+1,z1=ramp.y2*2+1,
                    y0=baseY+(ramp.reverse?FLOOR_HEIGHT:0),
                    y1=baseY+(ramp.reverse?0:FLOOR_HEIGHT);
                scene.add(slopedDeck(x0,x1,z0,z1,y0,y1,.28,rampMaterial));
                // Masonry retaining walls visibly close the space beneath each
                // ramp. On the lower floor you must walk around these walls;
                // the upper landing stays open, without invisible collision.
                const bottom=baseY;
                const faceVerts=(z,side)=>new Float32Array([
                    x0,bottom,z, x1,bottom,z, x1,y1-.28,z,
                    x0,bottom,z, x1,y1-.28,z, x0,y0-.28,z
                ]);
                const retainingMat=new THREE.MeshPhongMaterial({
                    map:masonryTexture, color:0xa6a39d,
                    side:THREE.DoubleSide,shininess:2
                });
                for(const z of [z0,z1]){
                    const geometry=new THREE.BufferGeometry();
                    geometry.setAttribute('position',new THREE.BufferAttribute(faceVerts(z),3));
                    geometry.computeVertexNormals();
                    const retaining=new THREE.Mesh(geometry,retainingMat);
                    scene.add(retaining);
                }
                // Close the underside with a triangular volume rather than
                // only an open face, so the lower passage has a clear barrier.
                const lowX=ramp.reverse?x1:x0,highX=ramp.reverse?x0:x1;
                const lowY=baseY,highY=baseY+FLOOR_HEIGHT-.28;
                const baseWall=new THREE.Mesh(
                    new THREE.BoxGeometry(.25,FLOOR_HEIGHT-.28,z1-z0),
                    retainingMat
                );
                baseWall.position.set(highX,baseY+(FLOOR_HEIGHT-.28)/2,(z0+z1)/2);
                scene.add(baseWall);
                for(const z of [z0+.18,z1-.18]){
                    const start=new THREE.Vector3(x0,y0+1.12,z);
                    const finish=new THREE.Vector3(x1,y1+1.12,z);
                    const delta=finish.clone().sub(start);
                    const rail=new THREE.Mesh(new THREE.BoxGeometry(delta.length(),.14,.17),railMat);
                    rail.position.copy(start).add(finish).multiplyScalar(.5);
                    rail.rotation.z=Math.atan2(delta.y,delta.x);scene.add(rail);
                    for(const x of [x0+1,x1-1]){
                        const t=(x-x0)/(x1-x0);
                        const post=new THREE.Mesh(new THREE.BoxGeometry(.13,1.1,.13),railMat);
                        post.position.set(x,y0+(y1-y0)*t+.55,z);scene.add(post);
                    }
                }
                for(const [x,y] of [[x0,y0],[x1,y1]]){
                    const stripe=new THREE.Mesh(new THREE.BoxGeometry(.24,.035,z1-z0-.8),warningMat);
                    stripe.position.set(x,y+.05,(z0+z1)/2);scene.add(stripe);
                }
            }

            // Aligned parking bays stay inside rooms and never cut through walls,
            // columns, ramps, or parked cars. Mirror them on both garage floors.
            const markings=[],roomBands=[[2,34],[36,69],[71,104],[106,137]],bayRows=[12,36,60,84];
            const bayLineClear=(x,y)=>{
                for(let checkY=Math.floor(y-2.5);checkY<=Math.ceil(y+2.5);checkY++)if(MAP[checkY]?.[Math.floor(x)]!==0||rampAt(x,checkY))return false;
                return FLOOR_CAR_SPOTS.every(spots=>!spots.some(([carX,carY])=>Math.abs(x-(carX+.5))<1.4&&Math.abs(y-(carY+.5))<4));
            };
            for(const y of bayRows)for(const [left,right] of roomBands)for(let x=left+4;x<right-2;x+=6)if(bayLineClear(x,y)){
                for(const floorY of FLOOR_LEVELS)markings.push([x*2+1,floorY+(floorY?.355:.035),y*2+1,.16,10]);
            }
            const markGeo=new THREE.BoxGeometry(1,.025,1),markMat=new THREE.MeshBasicMaterial({color:0xe5d26c}),marks=new THREE.InstancedMesh(markGeo,markMat,markings.length);
            markings.forEach(([x,y,z,w,d],i)=>{transform.compose(new THREE.Vector3(x,y,z),new THREE.Quaternion(),new THREE.Vector3(w,1,d));marks.setMatrixAt(i,transform)});marks.instanceMatrix.needsUpdate=true;scene.add(marks);

            // Fluorescent fixtures are emissive-looking props only; they add no costly dynamic lights.
            const lampPositions=[];for(let z=14;z<MAP_SIZE_Y*2-10;z+=24)for(let x=14;x<MAP_SIZE_X*2-10;x+=28)lampPositions.push([x,z]);
            const lampGeo=new THREE.BoxGeometry(8,.10,.65),lampMat=new THREE.MeshBasicMaterial({color:0xeaf6dd});
            const allLampPositions=FLOOR_LEVELS.flatMap(floorY=>lampPositions.map(([x,z])=>[x,floorY+7.7,z]));
            if(IS_GARAGE){const garageLamps=new THREE.InstancedMesh(lampGeo,lampMat,allLampPositions.length);allLampPositions.forEach(([x,y,z],i)=>{transform.makeTranslation(x,y,z);garageLamps.setMatrixAt(i,transform)});garageLamps.instanceMatrix.needsUpdate=true;scene.add(garageLamps)}

            if(IS_DOCKS){
                const containerGeo=new THREE.BoxGeometry(1,1,1),containerGroups=new Map();
                for(const c of YARD_CONTAINERS){
                    if(c.open)continue;
                    const levels=Math.max(1,Math.round(c.h/CONTAINER_LEVEL_HEIGHT));
                    if(!containerGroups.has(c.c))containerGroups.set(c.c,[]);
                    for(let level=0;level<levels;level++)containerGroups.get(c.c).push({...c,level});
                }
                for(const [color,items] of containerGroups){
                    const material=new THREE.MeshPhongMaterial({map:containerTexture,color,shininess:12});
                    const mesh=new THREE.InstancedMesh(containerGeo,material,items.length);
                    items.forEach((c,i)=>{
                        transform.compose(
                            new THREE.Vector3((c.x+c.w/2)*2+1,c.level*CONTAINER_LEVEL_HEIGHT+CONTAINER_LEVEL_HEIGHT/2-.04,(c.y+c.d/2)*2+1),
                            new THREE.Quaternion(),new THREE.Vector3(c.w*2,CONTAINER_LEVEL_HEIGHT-.08,c.d*2)
                        );mesh.setMatrixAt(i,transform);
                    });
                    mesh.instanceMatrix.needsUpdate=true;scene.add(mesh);
                }
                for(const c of YARD_CONTAINERS.filter(container=>container.open)){
                    const shell=new THREE.Group(),material=new THREE.MeshPhongMaterial({map:containerTexture,color:c.c,shininess:12}),horizontal=c.w>c.d;
                    const roof=new THREE.Mesh(new THREE.BoxGeometry(c.w*2,.18,c.d*2),material);roof.position.y=CONTAINER_LEVEL_HEIGHT-.09;shell.add(roof);
                    for(const side of [-1,1]){
                        const wall=new THREE.Mesh(new THREE.BoxGeometry(horizontal?c.w*2:.18,CONTAINER_LEVEL_HEIGHT-.18,horizontal?.18:c.d*2),material);
                        wall.position.set(horizontal?0:side*(c.w-.09),CONTAINER_LEVEL_HEIGHT/2,horizontal?side*(c.d-.09):0);shell.add(wall);
                    }
                    const doorWidth=2.48,sideSpan=((horizontal?c.d:c.w)*2-doorWidth)/2,headerHeight=.55;
                    for(const end of [-1,1]){
                        for(const side of [-1,1]){const jamb=new THREE.Mesh(new THREE.BoxGeometry(horizontal?.18:sideSpan,CONTAINER_LEVEL_HEIGHT-headerHeight,horizontal?sideSpan:.18),material);jamb.position.set(horizontal?end*(c.w-.09):side*(doorWidth/2+sideSpan/2), (CONTAINER_LEVEL_HEIGHT-headerHeight)/2, horizontal?side*(doorWidth/2+sideSpan/2):end*(c.d-.09));shell.add(jamb)}
                        const header=new THREE.Mesh(new THREE.BoxGeometry(horizontal?.18:doorWidth,headerHeight,horizontal?doorWidth:.18),material);header.position.set(horizontal?end*(c.w-.09):0,CONTAINER_LEVEL_HEIGHT-headerHeight/2,horizontal?0:end*(c.d-.09));shell.add(header);
                        for(const side of [-1,1]){const door=new THREE.Mesh(new THREE.BoxGeometry(horizontal?.14:doorWidth/2-.08,CONTAINER_LEVEL_HEIGHT-.28,horizontal?doorWidth/2-.08:.14),material);door.position.set(horizontal?end*(c.w+.56):side*(doorWidth*.31),(CONTAINER_LEVEL_HEIGHT-.28)/2,horizontal?side*(doorWidth*.31):end*(c.d+.56));door.rotation.y=(horizontal?side*end:-side*end)*.72;shell.add(door)}
                    }
                    const floor=new THREE.Mesh(new THREE.BoxGeometry(c.w*2,.12,c.d*2),material);floor.position.y=.06;shell.add(floor);
                    shell.position.set((c.x+c.w/2)*2+1,0,(c.y+c.d/2)*2+1);scene.add(shell);
                }
                const ribMat=new THREE.MeshBasicMaterial({color:0x1b2227,transparent:true,opacity:.42});
                const ribGeo=new THREE.BoxGeometry(.11,2.28,.08),ribTransforms=[];
                for(const c of YARD_CONTAINERS.filter(container=>!container.open))for(let level=0;level<Math.max(1,Math.round(c.h/CONTAINER_LEVEL_HEIGHT));level++)for(let step=1;step<Math.floor(c.w/2);step++)ribTransforms.push([(c.x+step*2)*2+1,level*CONTAINER_LEVEL_HEIGHT+CONTAINER_LEVEL_HEIGHT/2,c.y*2+.96],[(c.x+step*2)*2+1,level*CONTAINER_LEVEL_HEIGHT+CONTAINER_LEVEL_HEIGHT/2,(c.y+c.d)*2+1.04]);
                const ribs=new THREE.InstancedMesh(ribGeo,ribMat,ribTransforms.length);ribTransforms.forEach(([x,y,z],i)=>{transform.makeTranslation(x,y,z);ribs.setMatrixAt(i,transform)});ribs.instanceMatrix.needsUpdate=true;scene.add(ribs);
                const rampMat=new THREE.MeshPhongMaterial({color:0xd7c26b,shininess:10});
                for(const r of YARD_ACCESS_RAMPS){
                    const length=(r.x2-r.x1)*2,width=(r.y2-r.y1)*2,rise=r.h-r.base,angle=Math.atan2(rise,length)*(r.reverse?-1:1);
                    const access=new THREE.Mesh(new THREE.BoxGeometry(length,.28,width),rampMat);
                    access.position.set((r.x1+r.x2)+1,(r.base+r.h)/2,(r.y1+r.y2)+1);access.rotation.z=angle;scene.add(access);
                }
                const water=new THREE.Mesh(new THREE.PlaneGeometry(MAP_SIZE_X*2,22),new THREE.MeshPhongMaterial({color:0x244f64,shininess:75}));
                water.rotation.x=-Math.PI/2;water.position.set(MAP_SIZE_X,.02,MAP_SIZE_Y*2+10);scene.add(water);
                // Real terminals are organised around truck corridors, gates and
                // quay cranes. These lightweight props keep the parkour routes but
                // make the yard read as working dock infrastructure.
                const laneMat=new THREE.MeshBasicMaterial({color:0xe8d36b}),whiteMat=new THREE.MeshBasicMaterial({color:0xe7ecec});
                for(const x of [35,70,105,140,175,210,245]){const lane=new THREE.Mesh(new THREE.BoxGeometry(.18,.035,150),laneMat);lane.position.set(x,.045,98);scene.add(lane)}
                for(let z=20;z<180;z+=22){const dash=new THREE.Mesh(new THREE.BoxGeometry(7,.04,.3),whiteMat);dash.position.set(140,.05,z);scene.add(dash)}
                const steel=new THREE.MeshPhongMaterial({color:0xd39a2f,shininess:20}),darkSteel=new THREE.MeshPhongMaterial({color:0x26313a});
                for(const craneX of [48,140,232]){
                    const crane=new THREE.Group();
                    for(const side of [-1,1]){const leg=new THREE.Mesh(new THREE.BoxGeometry(2.1,28,2.1),steel);leg.position.set(side*13,14,0);crane.add(leg)}
                    const beam=new THREE.Mesh(new THREE.BoxGeometry(35,2.2,2.3),steel);beam.position.y=27;crane.add(beam);
                    const boom=new THREE.Mesh(new THREE.BoxGeometry(2,2,32),steel);boom.position.set(0,27,15);crane.add(boom);
                    const trolley=new THREE.Mesh(new THREE.BoxGeometry(4,2.3,4),darkSteel);trolley.position.set(0,25,13);crane.add(trolley);
                    crane.position.set(craneX,0,MAP_SIZE_Y*2-5);scene.add(crane);
                }
                const boothMat=new THREE.MeshPhongMaterial({color:0xd8d4c7}),glassMat=new THREE.MeshPhongMaterial({color:0x31586c,shininess:80});
                for(let i=0;i<5;i++){const booth=new THREE.Mesh(new THREE.BoxGeometry(5,3.4,7),boothMat);booth.position.set(18+i*12,1.7,8);scene.add(booth);const windowPane=new THREE.Mesh(new THREE.BoxGeometry(3.6,1.4,.12),glassMat);windowPane.position.set(18+i*12,2.1,4.44);scene.add(windowPane)}
                for(const [x,z,color] of [[42,53,0xd8d4c7],[135,68,0x2d6486],[218,116,0xb94437],[164,160,0xd0a22b]]){
                    const cab=new THREE.Mesh(new THREE.BoxGeometry(4.2,3.2,5.5),new THREE.MeshPhongMaterial({color}));cab.position.set(x,1.65,z);scene.add(cab);
                    const trailer=new THREE.Mesh(new THREE.BoxGeometry(5,4.8,16),new THREE.MeshPhongMaterial({color:0xd4d7d6}));trailer.position.set(x,2.5,z+10);scene.add(trailer);
                }
            }

            if(SCENERY_BOXES.length){
                const facadeMats=new Map();
                const tokyoFacade=box=>{
                    const key=`tokyo:${box.style}:${box.h>55}:${box.rural}`;if(facadeMats.has(key))return facadeMats.get(key);
                    const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;const ctx=canvas.getContext('2d'),colors=['#4b565e','#62534e','#60686a','#4b515a','#807567'];ctx.fillStyle=colors[box.style||0];ctx.fillRect(0,0,128,256);
                    const rows=box.rural?2:8;for(let row=0;row<rows;row++){ctx.fillStyle='#303a42';ctx.fillRect(0,row*(box.rural?128:32)+(box.rural?124:30),128,2);for(let col=0;col<5;col++){ctx.fillStyle=(row+col+box.style)%3?'#c7b382':'#1d2b37';ctx.fillRect(7+col*24,(box.rural?28:6)+row*(box.rural?128:32),14,box.rural?50:18)}}
                    const texture=new THREE.CanvasTexture(canvas);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(1,box.h>55?3:1);const material=new THREE.MeshPhongMaterial({map:texture,emissiveMap:texture,emissive:0x343434,emissiveIntensity:.24,shininess:4});facadeMats.set(key,material);return material;
                };
                const manhattanFacade=box=>{
                    const key='manhattan:'+box.c;
                    if(facadeMats.has(key))return facadeMats.get(key);
                    const tile=document.createElement('canvas');tile.width=128;tile.height=256;
                    const ctx=tile.getContext('2d');ctx.fillStyle='#'+new THREE.Color(box.c).getHexString();ctx.fillRect(0,0,128,256);
                    for(let row=0;row<8;row++){
                        ctx.fillStyle='rgba(18,25,31,.33)';ctx.fillRect(0,row*32,128,4);
                        for(let col=0;col<5;col++){
                            ctx.fillStyle=(row+col+Math.round(box.h))%4===0?'#bfb18c':'#203949';
                            ctx.fillRect(7+col*24,8+row*32,14,17);
                            ctx.fillStyle='rgba(212,226,232,.22)';ctx.fillRect(7+col*24,8+row*32,14,2);
                        }
                    }
                    const texture=new THREE.CanvasTexture(tile);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
                    texture.repeat.set(2,Math.max(1,Math.round(box.h/38)));
                    const material=new THREE.MeshPhongMaterial({map:texture,color:0xd3d6d8,shininess:8});
                    facadeMats.set(key,material);return material;
                };
                for(const box of SCENERY_BOXES){
                    if(!facadeMats.has(box.c))facadeMats.set(box.c,new THREE.MeshPhongMaterial({color:box.c,shininess:8}));
                    const material=box.kind==='tokyo'?tokyoFacade(box):box.kind==='manhattan'?manhattanFacade(box):facadeMats.get(box.c),lowerHeight=box.kind==='tokyo'&&box.h>55?box.h*.72:box.h;
                    const building=new THREE.Mesh(new THREE.BoxGeometry(box.w*2,lowerHeight,box.d*2),material);building.position.set((box.x+box.w/2)*2+1,lowerHeight/2,(box.y+box.d/2)*2+1);scene.add(building);
                    if(lowerHeight<box.h){const upper=new THREE.Mesh(new THREE.BoxGeometry(box.w*1.52,box.h-lowerHeight,box.d*1.52),material);upper.position.set(building.position.x,lowerHeight+(box.h-lowerHeight)/2,building.position.z);scene.add(upper)}
                    const roof=new THREE.Mesh(new THREE.BoxGeometry(box.w*2+.25,.35,box.d*2+.25),new THREE.MeshBasicMaterial({color:0x20262d}));roof.position.set(building.position.x,box.h+.18,building.position.z);scene.add(roof);
                    if(box.kind!=='tokyo'&&box.kind!=='manhattan'&&box.h>12){const windows=new THREE.Mesh(new THREE.BoxGeometry(box.w*1.45,box.h*.72,.08),new THREE.MeshBasicMaterial({color:0xb8d5d8,transparent:true,opacity:.58}));windows.position.set(building.position.x,box.h*.52,building.position.z-box.d-0.05);scene.add(windows)}
                    if(box.kind==='tokyo'&&box.rural){const ruralRoof=new THREE.Mesh(new THREE.ConeGeometry(1,1,4),new THREE.MeshPhongMaterial({color:0x26303c}));ruralRoof.scale.set(box.w*1.55,1.75,box.d*1.55);ruralRoof.rotation.y=Math.PI/4;ruralRoof.position.set(building.position.x,box.h+1,building.position.z);scene.add(ruralRoof)}
                }
                if(MAP_ID==='tokyo'){
                    const tower=new THREE.Group(),red=new THREE.MeshPhongMaterial({color:0xd44424}),white=new THREE.MeshPhongMaterial({color:0xe8e4d8}),dark=new THREE.MeshPhongMaterial({color:0x373034}),up=new THREE.Vector3(0,1,0);
                    const towerBox=(w,h,d,x,y,z,mat)=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);tower.add(mesh)};
                    const beam=(start,end,radius,mat)=>{const delta=end.clone().sub(start),mesh=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,6),mat);mesh.scale.set(radius,delta.length(),radius);mesh.position.copy(start).add(end).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(up,delta.normalize());tower.add(mesh)};
                    towerBox(17,5,14,0,2.95,0,dark);towerBox(14.5,.9,11.5,0,5.8,0,white);towerBox(1.3,40,1.3,0,26,0,white);
                    const halfAt=y=>y<=28?THREE.MathUtils.lerp(12,5,(y-.45)/27.55):THREE.MathUtils.lerp(5,1.9,(y-28)/18),corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
                    for(let y=.5;y<46;y+=3.5){const top=Math.min(46,y+3.5),low=halfAt(y),high=halfAt(top),mat=y<34?red:y<40?white:red;corners.forEach(([sx,sz],index)=>{const next=corners[(index+1)%4];beam(new THREE.Vector3(sx*low,y,sz*low),new THREE.Vector3(sx*high,top,sz*high),y<28?.32:.18,mat);if(y>5){beam(new THREE.Vector3(sx*low,y,sz*low),new THREE.Vector3(next[0]*low,y,next[1]*low),.1,mat);beam(new THREE.Vector3(sx*low,y,sz*low),new THREE.Vector3(next[0]*high,top,next[1]*high),.07,mat)}})}
                    for(const [y,width] of [[28,11.5],[46,5.5]]){towerBox(width,1.7,width,0,y,0,new THREE.MeshPhongMaterial({color:0xffd7a3}));towerBox(width+.5,.4,width+.5,0,y+1,0,white)}
                    const antenna=new THREE.Mesh(new THREE.CylinderGeometry(.08,.38,42,8),red);antenna.position.y=67;tower.add(antenna);
                    tower.scale.setScalar(2);tower.position.set(MAP_SIZE_X,0,MAP_SIZE_Y);scene.add(tower);
                }
            }

            // Batched, shared-geometry parked vehicles. Previously every car
            // allocated its own meshes/materials/geometries (body, cabin, glass
            // and four wheels), causing many draw calls near the parking bays.
            const carColors=[0x9e2f32,0x315c83,0x44474b,0xb6b7b0,0x6d5132,0x284f43];
            const CAR_SPECS=[
                {w:3.5,l:6.2,hood:.75,roof:1.02,roofLength:3.05}, // hatchback
                {w:3.55,l:7.1,hood:.8,roof:1.0,roofLength:3.75}, // saloon
                {w:3.8,l:6.8,hood:1.04,roof:1.35,roofLength:3.9}, // SUV
                {w:3.9,l:7.5,hood:1.22,roof:1.57,roofLength:4.65} // van
            ];
            const garageCars=FLOOR_CAR_SPOTS.flatMap((spots,floor)=>spots.map(([cx,cy,type],i)=>({
                x:cx*2+2,y:FLOOR_LEVELS[floor],z:cy*2+2,
                gridX:cx,gridY:cy,type,color:(i+floor*2)%carColors.length,
                rotated:((i+floor)%2)!==0,floor
            })));
            // Geometry is shared by every car and each component is instanced.
            const cube=new THREE.BoxGeometry(1,1,1);
            const tire=new THREE.CylinderGeometry(.45,.45,.3,10);
            tire.rotateZ(Math.PI/2);
            const bodyMats=carColors.map(color=>new THREE.MeshPhongMaterial({color,shininess:32}));
            const glassMat=new THREE.MeshPhongMaterial({color:0x223743,shininess:74});
            const tireMat=new THREE.MeshPhongMaterial({color:0x131619,shininess:7});
            const carHeadlampMat=new THREE.MeshBasicMaterial({color:0xe2e2cc});
            const tailMat=new THREE.MeshBasicMaterial({color:0x971e1c});
            const componentGroups=new Map();
            const addPart=(geometry,material,pos,scale,car)=>{
                const key=material.uuid+':'+geometry.uuid;
                if(!componentGroups.has(key))componentGroups.set(key,{geometry,material,instances:[]});
                componentGroups.get(key).instances.push({pos,scale,car});
            };
            for(const car of garageCars){
                const spec=CAR_SPECS[car.type],body=bodyMats[car.color],half=spec.l/2;
                addPart(cube,body,[0,.42+spec.hood/2,0],[spec.w,spec.hood,spec.l],car);
                // Raised cabin, separate windscreen, rear window and side glazing
                // produce a recognizable silhouette at a fraction of the draw calls.
                const cabinBottom=.42+spec.hood,cabinHeight=spec.roof;
                const roofLength=spec.roofLength,roofOffset=car.type===0?.08:car.type===3?-.1:-.2;
                addPart(cube,body,[0,cabinBottom+cabinHeight/2,roofOffset],[spec.w*.86,cabinHeight,roofLength],car);
                addPart(cube,glassMat,[0,cabinBottom+cabinHeight*.52,roofOffset-roofLength/2-.035],[spec.w*.79,cabinHeight*.72,.085],car);
                addPart(cube,glassMat,[0,cabinBottom+cabinHeight*.52,roofOffset+roofLength/2+.035],[spec.w*.79,cabinHeight*.68,.085],car);
                for(const side of [-1,1]){
                    addPart(cube,glassMat,[side*spec.w*.438,cabinBottom+cabinHeight*.55,roofOffset],[.052,cabinHeight*.57,roofLength*.76],car);
                    for(const z of [-spec.l*.32,spec.l*.32])
                        addPart(tire,tireMat,[side*(spec.w/2+.04),.45,z],[1,1,1],car);
                    addPart(cube,carHeadlampMat,[side*spec.w*.28,.66,-half-.026],[.56,.24,.07],car);
                    addPart(cube,tailMat,[side*spec.w*.28,.67,half+.026],[.58,.22,.07],car);
                }
            }
            const instanceMatrix=new THREE.Matrix4(),q=new THREE.Quaternion(),rotationAxis=new THREE.Vector3(0,1,0);
            for(const group of componentGroups.values()){
                const batch=new THREE.InstancedMesh(group.geometry,group.material,group.instances.length);
                batch.frustumCulled=false;
                group.instances.forEach(({pos,scale,car},index)=>{
                    q.setFromAxisAngle(rotationAxis,car.rotated?Math.PI:0);
                    const p=new THREE.Vector3(...pos).applyQuaternion(q).add(new THREE.Vector3(car.x,car.y,car.z));
                    instanceMatrix.compose(p,q,new THREE.Vector3(...scale));
                    batch.setMatrixAt(index,instanceMatrix);
                });
                batch.instanceMatrix.needsUpdate=true;scene.add(batch);
            }
            // Start away from the centre so every round opens differently.
            respawnSpawns=[];for(let y=5;y<MAP_SIZE_Y-5;y++)for(let x=5;x<MAP_SIZE_X-5;x++)if(MAP[y][x]===0&&!rampAt(x,y)&&!yardContainerAt(x+.5,y+.5)&&!yardRampAt(x+.5,y+.5)&&Math.hypot(x-MAP_SIZE_X/2,y-MAP_SIZE_Y/2)>27)respawnSpawns.push([x+.5,y+.5]);
            const authoredSpawns={annex:[7.25,26.5],manhattan:[184,192],tokyo:[234,174],training:[280,280]};
            const spawn=authoredSpawns[MAP_ID]||respawnSpawns[Math.floor(Math.random()*respawnSpawns.length)]||[3.5,3.5];
            player.position = new THREE.Vector3(spawn[0], 12, spawn[1]);
            player.x = spawn[0];
            player.y = spawn[1];
            player.floorY = SPAWN_FLOOR_Y;

            // --- BOT SPAWN ---
const loader = new THREE.TextureLoader();
const BOT_TYPES=[
 {src:'./assets/nextbot-chaser.png'},
 {src:'./assets/nextbots/staring-cat.jpg'},
 {src:'./assets/nextbots/moai.jpg'},
 {src:'./assets/nextbots/crying-cat.jpg'},
 {src:'./assets/nextbots/aag.jpg'},
 {src:'./assets/nextbots/aint-got-time.jpg'},
 {src:'./assets/nextbots/badchoice.jpg'},
 {src:'./assets/nextbots/blb.jpg'},
 {src:'./assets/nextbots/boat.jpg'},
 {src:'./assets/nextbots/both.jpg'},
 {src:'./assets/nextbots/captain.jpg'},
 {src:'./assets/nextbots/cheems.jpg'},
 {src:'./assets/nextbots/cmm.jpg'},
 {src:'./assets/nextbots/disastergirl.jpg'},
 {src:'./assets/nextbots/doge.jpg'},
 {src:'./assets/nextbots/drake.jpg'},
 {src:'./assets/nextbots/grumpycat.jpg'},
 {src:'./assets/nextbots/harold.jpg'},
 {src:'./assets/nextbots/oag.jpg'},
 {src:'./assets/nextbots/oprah.jpg'},
 {src:'./assets/nextbots/persian.jpg'},
 {src:'./assets/nextbots/rollsafe.jpg'},
 {src:'./assets/nextbots/ss.jpg'},
 {src:'./assets/nextbots/success.jpg'}
];
for (let b = 0; b < botSpawns.length; b++) {
    const spawn=botSpawns[b],type=BOT_TYPES[b%BOT_TYPES.length];
    const backing = new THREE.Sprite(new THREE.SpriteMaterial({color:0xf4f1e8,depthWrite:false}));
    backing.position.copy(spawn.position);backing.scale.set(10.2,7.2,1);backing.renderOrder=3;scene.add(backing);
    const bot = new THREE.Sprite(new THREE.SpriteMaterial({map:loader.load(type.src),transparent:true,alphaTest:.02,color:0xffffff,depthWrite:false}));
    bot.position.copy(spawn.position);bot.scale.set(9.8,6.8,1);bot.renderOrder=4;scene.add(bot);
    bots.push({mesh:bot,backing,label:null,baseSpeed:48,speedMult:1,vx:0,vz:0,floorY:spawn.floorY,targetId:null,wanderX:MAP_SIZE_X/2,wanderY:MAP_SIZE_Y/2,wanderUntil:0,rampRoute:null,rampStep:0,nextFloorChange:performance.now()+4000+Math.random()*6000});
}
        }

        function resize() {
            screenWidth = window.innerWidth;
            screenHeight = window.innerHeight;
            if (renderer) {
                renderer.setSize(screenWidth, screenHeight);
            }
            if (camera) {
                camera.aspect = screenWidth / screenHeight;
                camera.updateProjectionMatrix();
            }
        }

        // --- Input and Controls ---
        // --- Cheats Menu Key Sequence Logic ---
        // Sequence: press "ç", then type ".,.,.,.,"
        let cheatStage = 0;
        let cheatBuffer = "";
        function handleCheatSequence(e) {
            // Only trigger if not in settings or cheats menu
            if (settingsMenu.style.display === 'flex' || cheatsMenu.style.display === 'flex') return;
            if (cheatStage === 0) {
                // Accept both lowercase and uppercase 'ç'
                if (e.key === 'ç' || e.key === 'Ç') {
                    cheatStage = 1;
                    cheatBuffer = "";
                }
            } else if (cheatStage === 1) {
                // Accept only digits
                if (e.key === '6' || e.key === '7') {
                    cheatBuffer += e.key;
                    if (cheatBuffer.length > 8) {
                        cheatBuffer = cheatBuffer.slice(-8);
                    }
                    if (cheatBuffer === '67676767') {
                        // Show cheats menu
                        cheatsMenu.style.display = 'flex';
                        cheatStage = 0;
                        cheatBuffer = "";
                    }
                } else {
                    // Any other key resets
                    cheatStage = 0;
                    cheatBuffer = "";
                }
            }
        }

        let touchMoveX=0,touchMoveY=0,touchJumpHeld=false;
        function initTouchControls(){
            const stick=document.getElementById('touch-stick'),knob=document.getElementById('touch-knob'),look=document.getElementById('touch-look');let stickId=null,lookId=null,lastX=0,lastY=0;
            const updateStick=e=>{const r=stick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.hypot(dx,dy),k=Math.min(42,len)/(len||1);touchMoveX=len<5?0:dx/42*k;touchMoveY=len<5?0:dy/42*k;knob.style.transform=`translate(${dx*k}px,${dy*k}px)`};
            const reset=e=>{if(e&&e.pointerId!==stickId)return;stickId=null;touchMoveX=touchMoveY=0;knob.style.transform='translate(0,0)';for(const key of ['position','left','top','bottom','opacity'])stick.style[key]=''};
            canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||!gameStarted||e.clientX>=innerWidth/2||stickId!==null)return;e.preventDefault();stickId=e.pointerId;Object.assign(stick.style,{position:'fixed',left:`${e.clientX-66}px`,top:`${e.clientY-66}px`,bottom:'auto',opacity:'.88'});canvas.setPointerCapture(e.pointerId);updateStick(e)});
            canvas.addEventListener('pointermove',e=>{if(e.pointerId===stickId)updateStick(e)});
            for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,reset);
            look.addEventListener('pointerdown',e=>{lookId=e.pointerId;lastX=e.clientX;lastY=e.clientY;look.setPointerCapture(e.pointerId)});
            look.addEventListener('pointermove',e=>{if(e.pointerId!==lookId)return;player.dir-=(e.clientX-lastX)*.006*player.sensitivity;player.pitch=Math.max(-1.45,Math.min(1.45,player.pitch-(e.clientY-lastY)*.006*player.sensitivity));lastX=e.clientX;lastY=e.clientY});
            for(const type of ['pointerup','pointercancel','lostpointercapture'])look.addEventListener(type,e=>{if(e.pointerId===lookId)lookId=null});
            const jumpButton=document.getElementById('touch-jump');
            jumpButton.addEventListener('pointerdown',e=>{e.stopPropagation();touchJumpHeld=true;jumpButton.setPointerCapture(e.pointerId);if(!player.isJumping){player.isJumping=true;player.zVel=.19}});
            for(const type of ['pointerup','pointercancel','lostpointercapture'])jumpButton.addEventListener(type,()=>{touchJumpHeld=false});
            addEventListener('blur',()=>reset());
        }

        function handleKeyDown(e) {
            const key = e.key.toLowerCase();
            keys[key] = true;
            if(e.key.startsWith('Arrow'))e.preventDefault();
            if ((key === keyBindings.pointer || key === 'shift') && !e.repeat && gameStarted && !isGameOver && !e.target?.closest?.('input, textarea, select, [contenteditable]')) {
                e.preventDefault();
                setNicoMouseLock(!isLocked);
            }
            if (key === 'escape' && isLocked) setNicoMouseLock(false);
            if (key === keyBindings.jump) e.preventDefault();
            if (key === keyBindings.jump && !e.repeat && !player.isJumping) {
                player.isJumping = true;
                player.zVel = 0.19;
            }
            // Toggle settings menu with "P"
            if (key === 'p' && !e.repeat) {
                settingsMenu.style.display = settingsMenu.style.display === 'flex' ? 'none' : 'flex';
                if(settingsMenu.style.display==='flex')setNicoMouseLock(false);
            }
            // Handle cheat key sequence
            handleCheatSequence(e);
            // Close cheats menu with Escape
            if (e.key === 'Escape' && cheatsMenu.style.display === 'flex') {
                cheatsMenu.style.display = 'none';
            }
        }
        function handleKeyUp(e) {
            const key = e.key.toLowerCase();
            keys[key] = false;
        }
        function applyNicoLook(dx,dy) {
            player.dir -= dx*player.rotSpeed*player.sensitivity;
            player.pitch = Math.max(-Math.PI/2+.01,Math.min(Math.PI/2-.01,player.pitch-dy*player.rotSpeed*player.sensitivity));
        }
        function handleMouseMove(e) {
            if(isLocked&&!hasNativeMouse)applyNicoLook(e.movementX,e.movementY);
        }
        function updateLockStatus() {
            if(hasNativeMouse)return;
            isLocked = document.pointerLockElement === canvas;
            document.body.classList.toggle('nico-mouse-locked',isLocked);
        }

        // --- Player and Bot Movement ---
        // --- Cheats Logic ---
        let phaseThroughWalls = false;

        // Listen to phase toggle
        phaseToggle.addEventListener('change', function() {
            phaseThroughWalls = phaseToggle.checked;
        });
        // Close button for cheats menu
        closeCheats.addEventListener('click', function() {
            cheatsMenu.style.display = 'none';
        });

        // The map ballot is displayed inside the game, not a full-screen
        // GAME OVER screen. The host owns the countdown and the result.
        const mapBallot={active:false,choices:[],votes:new Map(),selected:null,deadline:0,interval:null};
        const mapPrettyName=id=>MAP_NAMES[id]||id;
        function beginMapBallot(choices,deadline=Date.now()+30000) {
            if(mapBallot.active)return;
            mapBallot.active=true;
            const previousGameOver=document.getElementById('game-over-overlay');
            if(previousGameOver)previousGameOver.style.display='none';
            mapBallot.choices=choices;
            mapBallot.votes.clear();
            mapBallot.selected=null;
            mapBallot.deadline=deadline;
            setNicoMouseLock(false);
            let overlay=document.getElementById('map-vote-overlay');
            if(!overlay){
                overlay=document.createElement('div');overlay.id='map-vote-overlay';
                overlay.style.cssText='position:fixed;inset:0;z-index:9800;display:flex;align-items:center;justify-content:center;background:rgba(8,11,14,.57);font:500 15px system-ui,sans-serif;color:#f5f5f5';
                overlay.innerHTML='<div style="width:min(640px,92vw);border:1px solid #7a704d;border-radius:15px;background:#11171eea;padding:22px;box-shadow:0 20px 60px #0008"><div style="font-weight:750;font-size:16px;letter-spacing:.07em;color:#e9d17b">YOU SURVIVED</div><h2 style="margin:12px 0 3px;font-size:24px">Vote for the next map</h2><p id="vote-countdown" style="margin:0 0 16px;color:#aab3ba">30 seconds remaining</p><div id="vote-options" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px"></div><div style="display:flex;justify-content:space-between;gap:12px;margin-top:18px"><button id="vote-home" style="padding:9px 14px;background:#29313b;color:white;border:1px solid #5b6571;border-radius:8px">Home</button><button id="vote-close" style="padding:9px 14px;background:#222b34;color:white;border:1px solid #5b6571;border-radius:8px">Hide vote</button></div></div>';
                document.body.append(overlay);
                overlay.querySelector('#vote-home').onclick=returnToGameMenu;
                overlay.querySelector('#vote-close').onclick=()=>{overlay.style.display='none';document.getElementById('vote-reopen').style.display='block'};
            }
            overlay.style.display='flex';
            const reopen=document.getElementById('vote-reopen')||document.createElement('button');
            if(!reopen.id){reopen.id='vote-reopen';reopen.textContent='NEXT MAP VOTE';reopen.style.cssText='position:fixed;right:14px;top:90px;z-index:9700;background:#18232f;color:#efdc99;padding:9px 14px;border:1px solid #9b8546;border-radius:8px;cursor:pointer';document.body.append(reopen);reopen.onclick=()=>{overlay.style.display='flex';reopen.style.display='none'}}
            reopen.style.display='none';
            const box=overlay.querySelector('#vote-options');box.replaceChildren();
            for(const id of choices){
                const button=document.createElement('button');
                button.dataset.vote=id;
                button.style.cssText='min-height:88px;padding:10px;border-radius:10px;border:1px solid #46515b;background:#232d37;color:#f4f1ea;font:600 14px system-ui;cursor:pointer';
                button.textContent=mapPrettyName(id);
                button.onclick=()=>castMapVote(id);
                box.append(button);
            }
            const tick=()=>{
                const remain=Math.max(0,Math.ceil((mapBallot.deadline-Date.now())/1000));
                overlay.querySelector('#vote-countdown').textContent=remain+' seconds remaining';
                for(const button of box.children){
                    const id=button.dataset.vote;
                    const votes=Array.from(mapBallot.votes.values()).filter(v=>v===id).length;
                    button.textContent=mapPrettyName(id)+(netRole==='guest'?'':(' · '+votes+' vote'+(votes===1?'':'s')));
                    button.style.borderColor=mapBallot.selected===id?'#f4d06b':'#46515b';
                    button.style.background=mapBallot.selected===id?'#514527':'#232d37';
                }
                if(!remain&&netRole!=='guest')finalizeMapBallot();
            };
            clearInterval(mapBallot.interval);mapBallot.interval=setInterval(tick,250);tick();
        }
        function castMapVote(id){
            if(!mapBallot.active||!mapBallot.choices.includes(id))return;
            mapBallot.selected=id;
            if(netRole==='guest'&&roomSession)roomSession.client.send('map-vote',{id});
            else mapBallot.votes.set('host',id);
        }
        function finalizeMapBallot(){
            if(!mapBallot.active)return;
            const ordered=mapBallot.choices.map((id,index)=>({id,index,votes:Array.from(mapBallot.votes.values()).filter(v=>v===id).length}));
            ordered.sort((a,b)=>b.votes-a.votes||a.index-b.index);
            const winner=ordered[0].id;
            if(netRole==='host'&&roomSession)roomSession.lan.broadcast('next-map',{id:winner});
            moveToNextMap(winner);
        }
        function moveToNextMap(id){
            if(!mapBallot.active)return;
            mapBallot.active=false;clearInterval(mapBallot.interval);
            // Reconnect to a new session after navigation. A real page load cannot
            // preserve an existing WebRTC data channel.
            const mode=netRole==='solo'?'solo':netRole==='host'?'host':'guest';
            sessionStorage.setItem('nicos-random-game',mode);
            if(mode==='host')sessionStorage.setItem('nicos-auto-start','1');
            if(mode==='guest'&&roomSession?.room?.id)sessionStorage.setItem('nicos-pending-room',roomSession.room.id);
            const url=new URL(location.href);url.searchParams.set('map',id);location.href=url.href;
        }
        function roundEndBallot(){
            if(mapBallot.active)return;
            const others=RANDOM_MAPS.filter(id=>id!==MAP_ID);
            const choices=[...others].sort(()=>Math.random()-.5).slice(0,3);
            if(netRole==='guest')return; // only the host may start a shared vote
            beginMapBallot(choices);
            if(netRole==='host'&&roomSession)roomSession.lan.broadcast('map-vote-start',{choices,deadline:mapBallot.deadline});
        }

        // --- Round end overlay ---
        let isGameOver = false;
        let livesRemaining=2;
        function returnToGameMenu(){
            homeSpectating=true;
            setNicoMouseLock(false);
            document.getElementById('map-vote-overlay')?.setAttribute('hidden','');
            const ballot=document.getElementById('map-vote-overlay');
            if(ballot)ballot.style.display='none';
            const gameOver=document.getElementById('game-over-overlay');
            if(gameOver)gameOver.style.display='none';
            document.getElementById('vote-reopen')?.setAttribute('style','position:fixed;right:14px;top:90px;z-index:9700;background:#18232f;color:#efdc99;padding:9px 14px;border:1px solid #9b8546;border-radius:8px;cursor:pointer');
            document.getElementById('start-screen').style.display='flex';
            showMenuPanel('menu-main');
            if(netRole==='guest'&&roomSession)roomSession.client.send('player',{x:player.x,y:player.y,dir:player.dir,floorY:player.floorY,alive:false});
            // Do not close a host or client when viewing the home menu.
        }
        function respawnPlayer(){
            let best=respawnSpawns[0],bestDistance=-1;
            for(let i=0;i<Math.min(120,respawnSpawns.length);i++){
                const candidate=respawnSpawns[Math.floor(Math.random()*respawnSpawns.length)];
                const distance=Math.min(...bots.map(bot=>Math.hypot(bot.mesh.position.x-(candidate[0]*2+1),bot.mesh.position.z-(candidate[1]*2+1))));
                if(distance>bestDistance){best=candidate;bestDistance=distance}
            }
            if(best){player.x=best[0];player.y=best[1]}
            player.floorY=SPAWN_FLOOR_Y;player.z=0;player.zVel=0;player.isJumping=false;
            if(wsClient)wsClient.respawn({x:player.x,y:player.y,floorY:player.floorY,dir:player.dir,alive:true});
            invulnerableUntil=performance.now()+5000;
            hideGameOverOverlay();
            if(netRole==='guest'&&roomSession)roomSession.client.send('player',{x:player.x,y:player.y,floorY:SPAWN_FLOOR_Y,dir:player.dir,alive:true});
            requestAnimationFrame(gameLoop);
            // Respawn deliberately leaves cursor free until the player locks it again.
            setNicoMouseLock(false);
        }
        function showGameOverOverlay(won=false) {
            if(won){roundEndBallot();return;}
            if(isGameOver)return;
            if(!won)livesRemaining=Math.max(0,livesRemaining-1);
            isGameOver=true; setNicoMouseLock(false);
            let overlay=document.getElementById('game-over-overlay');
            if(!overlay){overlay=document.createElement('div');overlay.id='game-over-overlay';Object.assign(overlay.style,{position:'fixed',inset:'0',background:'rgba(0,0,0,.9)',display:'flex',flexDirection:'column',justifyContent:'center',alignItems:'center',zIndex:'9999',gap:'22px'});document.body.append(overlay)}
            overlay.innerHTML=`<div style="font:900 clamp(3rem,10vw,7rem) Impact,sans-serif;color:${won?'#f1d37e':'#ef3f3f'};letter-spacing:.06em">${won?'YOU SURVIVED':'GAME OVER'}</div><div style="display:flex;gap:12px">${won?'':`<button id="respawn-button" disabled style="padding:14px 24px;font:800 1rem inherit;background:#777;color:#bbb;border:0;cursor:not-allowed">${livesRemaining?'RESPAWN · 3':'RESPAWN'}</button>`}<button id="home-button" style="padding:14px 24px;font:800 1rem inherit;background:#222;color:#fff;border:1px solid #777;cursor:pointer">HOME</button></div>`;
            overlay.style.display='flex';
            document.getElementById('home-button').onclick=returnToGameMenu;
            if(!won&&livesRemaining>0){
                const respawn=document.getElementById('respawn-button'),readyAt=performance.now()+3000;
                const countdown=setInterval(()=>{
                    if(!document.body.contains(respawn)){clearInterval(countdown);return}
                    const left=Math.max(0,Math.ceil((readyAt-performance.now())/1000));
                    respawn.textContent=left?`RESPAWN · ${left}`:'RESPAWN';
                    if(!left){clearInterval(countdown);respawn.disabled=false;respawn.style.background='#f1d37e';respawn.style.color='#111';respawn.style.cursor='pointer';respawn.onclick=respawnPlayer}
                },100);
            }
        }
        function hideGameOverOverlay(){const overlay=document.getElementById('game-over-overlay');if(overlay)overlay.style.display='none';isGameOver=false}

        let lastHudSecond=-1;
        function update() {
            // UI status
            const currentSpeed = player.isJumping?player.jumpSpeed:player.speed;
            const keyLookSpeed=.035*player.sensitivity;
            if(keys[keyBindings.lookLeft])player.dir+=keyLookSpeed;
            if(keys[keyBindings.lookRight])player.dir-=keyLookSpeed;
            if(keys[keyBindings.lookUp])player.pitch=Math.min(Math.PI/2-.01,player.pitch+keyLookSpeed);
            if(keys[keyBindings.lookDown])player.pitch=Math.max(-Math.PI/2+.01,player.pitch-keyLookSpeed);
            const nowTime=performance.now(),releaseRemaining=Math.max(0,botReleaseAt-nowTime);
            const hudSecond=Math.ceil((releaseRemaining>0?releaseRemaining:Math.max(0,roundEndsAt-nowTime))/1000);
            if(hudSecond!==lastHudSecond){lastHudSecond=hudSecond;if(releaseRemaining>0){timerDisplay.textContent=`GET READY · ${hudSecond}`;updateSkipButton()}else{skipCountdown.style.display='none';timerDisplay.textContent=formatClock(roundEndsAt-nowTime)}}
            if(releaseRemaining<=0){gameTimer=Math.max(0,180-(roundEndsAt-nowTime)/1000);if(nowTime>=roundEndsAt){showGameOverOverlay(true);}}
            networkTick(nowTime);
            // Host sessions and the round timer continue while spectating or
            // voting, but this player's controls and bot targeting are disabled.
            if(isGameOver||homeSpectating||mapBallot.active)return;

            // 2D movement (X,Z on map; Y is up in 3D)
            // WASD: W = forward, S = backward, A = strafe left, D = strafe right (relative to camera yaw)
            let moveForward = 0, moveRight = 0;
            if (keys[keyBindings.forward]) moveForward -= 1;
            if (keys[keyBindings.back]) moveForward += 1;
            if (keys[keyBindings.right]) moveRight += 1;
            if (keys[keyBindings.left]) moveRight -= 1;
            moveForward += touchMoveY; moveRight += touchMoveX;
            // Normalize for diagonal movement
            let moveLen = Math.hypot(moveForward, moveRight);
            if (moveLen > 0) {
                moveForward /= moveLen;
                moveRight /= moveLen;
            }
            // Map forward/back and left/right to world X/Y using camera yaw (player.dir)
            // Forward: along yaw; Right: perpendicular to yaw (+90deg)
            // Movement relative to camera direction:
            // W: forward (camera), S: backward, A: left, D: right
            let moveX = (Math.sin(player.dir) * moveForward + Math.cos(player.dir) * moveRight) * currentSpeed;
            let moveY = (Math.cos(player.dir) * moveForward - Math.sin(player.dir) * moveRight) * currentSpeed;

            // Grid collision is constant-time; checking every rendered wall was the main frame-rate bottleneck.
            const carBlocked=(x,y)=>garageCarBlocked(x,y,0);
            const canStand=(x,y)=>{
                const radius=.32;
                const surface=surfaceHeightAt(x,y,player.floorY);
                const targetRamp=rampAt(x,y,player.floorY);
                const yardAccess=yardRampAt(x,y);
                const slopeStep=targetRamp||yardAccess?1.05:.65;
                const insideRampLane=!targetRamp||(y>=targetRamp.y1+.28&&y<=targetRamp.y2-.28);
                const mantleAllowance=player.floorY>0?.9:.03;
                const onYardRamp=yardRampAt(player.x,player.y),yardRampReachable=!yardAccess||onYardRamp||Math.abs(player.floorY-yardAccess.base)<.12||Math.abs(player.floorY-yardAccess.h)<.12;
                const canReachSurface=IS_DOCKS?(yardAccess?yardRampReachable&&surface<=player.floorY+slopeStep:surface<=player.floorY+.05):(player.isJumping?surface<=player.floorY+player.z+mantleAllowance:surface<=player.floorY+slopeStep);
                if(!canReachSurface||!insideRampLane||!canEnterRamp(x,y)||carBlocked(x,y))return false;
                if(IS_DOCKS&&!yardAccess&&yardContainerSideBlocked(x,y,player.floorY+player.z,radius))return false;
                if(SCENERY_BOXES.length&&sourceBuildingBlocked(x,y,radius))return false;
                for(const [px,py] of [[x-radius,y],[x+radius,y],[x,y-radius],[x,y+radius],[x-radius,y-radius],[x+radius,y-radius],[x-radius,y+radius],[x+radius,y+radius]]){
                    const cell=MAP[Math.floor(py)]?.[Math.floor(px)];
                    if((cell!==0&&cell!==3)||rampWallAt(px,py,player.floorY)||floorBarrierAt(px,py,player.floorY)||openContainerWallAt(px,py))return false;
                }
                return true;
            };
            let nextX = player.x + moveX;
            let nextY = player.y + moveY;
            if (phaseThroughWalls) {
                player.x = nextX;
                player.y = nextY;
            } else {
                if(canStand(nextX,player.y))player.x=nextX;
                if(canStand(player.x,nextY))player.y=nextY;
            }

            // Once on a ramp, keep the player's collision capsule inside its open
            // lane. This also recovers older saves/frames that landed in a guard wall.
            const activeRamp=rampAt(player.x,player.y,player.floorY);
            if(activeRamp)player.y=THREE.MathUtils.clamp(player.y,activeRamp.y1+.32,activeRamp.y2-.32);

            const groundHeight=surfaceHeightAt(player.x,player.y,player.floorY);
            // A jump keeps its take-off floor until landing. Previously crossing
            // above a ramp opening changed floorY mid-air and pulled the player down.
            if(!player.isJumping){
                if(groundHeight<player.floorY-.65){
                    const dropHeight=player.floorY-groundHeight;
                    player.floorY=groundHeight;player.isJumping=true;player.z=dropHeight;player.zVel=0;
                }
                else player.floorY=groundHeight;
            }

            // Jump physics
            if (player.isJumping) {
                player.z += player.zVel;
                player.zVel -= 0.008;
                const landingHeight=surfaceHeightAt(player.x,player.y,player.floorY);
                if (player.zVel<=0&&player.floorY+player.z<=landingHeight+.04) {
                    player.floorY=landingHeight;
                    player.z = 0;
                    if(keys[keyBindings.jump]||touchJumpHeld){player.zVel=.19;player.isJumping=true}
                    else {player.zVel=0;player.isJumping=false}
                }
            }

            // --- Bot collision detection (GAME OVER) ---
            // Player's world position
  const playerWorldX = player.x * 2 + 1;
            const playerWorldZ = player.y * 2 + 1;
            if(nowTime>=botReleaseAt&&nowTime>=invulnerableUntil)for (let i = 0; i < bots.length; i++) {
                const bot = bots[i];
                const botX = bot.mesh.position.x;
                const botZ = bot.mesh.position.z;
                const dist = Math.hypot(botX - playerWorldX, botZ - playerWorldZ);
                if (dist < 2.6 && Math.abs(bot.floorY-player.floorY)<2.5) {
                    if(netRole==='guest'&&roomSession)roomSession.client.send('player',{x:player.x,y:player.y,dir:player.dir,alive:false});
                    // Show Game Over overlay instead of alert
                    showGameOverOverlay();
                    return;
                }
            }

            // Camera position and rotation (centered in scaled world)
            if (camera) {
                camera.position.set(player.x * 2 + 1, 1.6 + player.floorY + player.z, player.y * 2 + 1);
                // Set camera rotation: pitch (up/down, X), yaw (left/right, Y), roll (Z)
                camera.rotation.set(player.pitch, player.dir, player.roll, 'YXZ');
                // Never draw the local network avatar inside its own first-person
                // camera. Nearby players also disappear only while intersecting the
                // camera, then return as soon as there is room to see them.
                remotePlayers.forEach(remote=>{
                    const insideCamera=remote.mesh.position.distanceToSquared(camera.position)<1.35;
                    remote.mesh.visible=remote.id!==localPeerId&&remote.alive&&!insideCamera;
                    if(remote.usesAvatar){const stride=remote.moving?Math.sin((remote.animPhase||0)+nowTime*.012)*.07:Math.sin(nowTime*.002)*.012;remote.mesh.position.y=remote.floorY+Math.abs(stride);remote.mesh.rotation.z=stride*.08}
                });
            }
            // --- Bot AI: A* pathfinding and wall sliding for multiple bots ---
            function astar(startX, startY, endX, endY, map) {
                const W = map[0].length, H = map.length;
                const open = [], closed = new Set();
                const cameFrom = {};
                function nodeKey(x, y) { return x + ',' + y; }
                function heuristic(x, y) {
                    // Euclidean distance for diagonal movement
                    return Math.hypot(x - endX, y - endY);
                }
                open.push({
                    x: startX, y: startY,
                    g: 0, f: heuristic(startX, startY)
                });
                // Allow diagonal movement
                const neighborOffsets = [
                    [1,0], [-1,0], [0,1], [0,-1],
                    [1,1], [1,-1], [-1,1], [-1,-1]
                ];
                while (open.length > 0) {
                    open.sort((a, b) => a.f - b.f);
                    const current = open.shift();
                    if (current.x === endX && current.y === endY) {
                        const path = [];
                        let k = nodeKey(endX, endY);
                        while (cameFrom[k]) {
                            path.push([parseInt(k.split(',')[0]), parseInt(k.split(',')[1])]);
                            k = cameFrom[k];
                        }
                        path.push([startX, startY]);
                        path.reverse();
                        return path;
                    }
                    closed.add(nodeKey(current.x, current.y));
                    for (const [dx, dy] of neighborOffsets) {
                        const nx = current.x + dx, ny = current.y + dy;
                        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                        if (map[ny][nx] !== 0) continue;
                        // Prevent diagonal movement through corners (corner cutting)
                        if (Math.abs(dx) === 1 && Math.abs(dy) === 1) {
                            if (map[current.y][nx] !== 0 || map[ny][current.x] !== 0) continue;
                        }
                        const nkey = nodeKey(nx, ny);
                        if (closed.has(nkey)) continue;
                        // Cost: 1 for straight, sqrt(2) for diagonal
                        const stepCost = (dx === 0 || dy === 0) ? 1 : Math.SQRT2;
                        const g = current.g + stepCost;
                        let found = open.find(n => n.x === nx && n.y === ny);
                        if (!found) {
                            open.push({
                                x: nx, y: ny,
                                g: g,
                                f: g + heuristic(nx, ny)
                            });
                            cameFrom[nkey] = nodeKey(current.x, current.y);
                        } else if (g < found.g) {
                            found.g = g;
                            found.f = g + heuristic(nx, ny);
                            cameFrom[nkey] = nodeKey(current.x, current.y);
                        }
                    }
                }
                return null;
            }
            // --- Independent bot pursuit and wandering ---
            for (let i = 0; i < bots.length; i++) {
                const bot = bots[i];
                // Map bot and player positions to grid (map units)
                const botMapX = Math.floor((bot.mesh.position.x - 1) / 2);
                const botMapY = Math.floor((bot.mesh.position.z - 1) / 2);

                // A bot locks onto the first player entering its detection radius. It keeps
                // that target until they die or escape the larger lose-track radius.
                const now=performance.now();
                const localTarget={id:'local',x:player.x,y:player.y,floorY:player.floorY,alive:!isGameOver&&!homeSpectating&&!mapBallot.active};
                const targets=[localTarget,...Array.from(remotePlayers.values())];
                const verticalReach=IS_DOCKS?8:2.5;
                let locked=targets.find(candidate=>candidate.id===bot.targetId&&candidate.alive&&Math.abs((candidate.floorY||0)-bot.floorY)<verticalReach);
                if(locked&&Math.hypot(botMapX-locked.x,botMapY-locked.y)>38){bot.targetId=null;locked=null}
                if(!locked){
                    locked=targets.filter(candidate=>candidate.alive&&Math.abs((candidate.floorY||0)-bot.floorY)<verticalReach&&Math.hypot(botMapX-candidate.x,botMapY-candidate.y)<=24).sort((a,b)=>Math.hypot(botMapX-a.x,botMapY-a.y)-Math.hypot(botMapX-b.x,botMapY-b.y))[0];
                    if(locked)bot.targetId=locked.id;
                }
                // Outside the chase radius, bots still stalk the nearest player on their
                // floor. A wide random offset keeps this looking like roaming rather than
                // giving every bot perfect knowledge of the player's exact position.
                const roamTarget=!locked?targets.filter(candidate=>candidate.alive&&Math.abs((candidate.floorY||0)-bot.floorY)<verticalReach).sort((a,b)=>Math.hypot(botMapX-a.x,botMapY-a.y)-Math.hypot(botMapX-b.x,botMapY-b.y))[0]:null;
                if(locked){bot.rampRoute=null;bot.rampStep=0}
                if(!locked&&bot.rampRoute&&Math.hypot(botMapX-bot.wanderX,botMapY-bot.wanderY)<2){
                    bot.rampStep++;
                    if(bot.rampStep<bot.rampRoute.length){bot.wanderX=bot.rampRoute[bot.rampStep].x;bot.wanderY=bot.rampRoute[bot.rampStep].y;bot._path=null}
                    else{bot.rampRoute=null;bot.rampStep=0;bot.wanderUntil=0;bot.nextFloorChange=now+9000+Math.random()*8000}
                }
                if(!locked&&!bot.rampRoute&&now>=bot.nextFloorChange)beginRampRoute(bot,now);
                if(!locked&&!bot.rampRoute&&(now>bot.wanderUntil||Math.hypot(botMapX-bot.wanderX,botMapY-bot.wanderY)<3)){
                    for(let tries=0;tries<40;tries++){
                        const angle=Math.random()*Math.PI*2,radius=7+Math.random()*15;
                        const x=Math.floor(roamTarget?roamTarget.x+Math.cos(angle)*radius:3+Math.random()*(MAP_SIZE_X-6));
                        const y=Math.floor(roamTarget?roamTarget.y+Math.sin(angle)*radius:3+Math.random()*(MAP_SIZE_Y-6));
                        if(x>1&&x<MAP_SIZE_X-1&&y>1&&y<MAP_SIZE_Y-1&&MAP[y][x]===0&&!floorBarrierAt(x,y,bot.floorY)){bot.wanderX=x;bot.wanderY=y;break}
                    }
                    bot.wanderUntil=now+3500+Math.random()*4500;
                }
                let targetX=Math.floor(locked?locked.x:bot.wanderX),targetY=Math.floor(locked?locked.y:bot.wanderY);
                targetX=Math.max(1,Math.min(MAP_SIZE_X-2,targetX));targetY=Math.max(1,Math.min(MAP_SIZE_Y-2,targetY));
                const botNav=FLOOR_NAV_MAPS[floorIndexAtHeight(bot.floorY)];
                // A blocked target is approached via the closest accessible cell.
                if(botNav[targetY]?.[targetX]!==0){
                    let best=null,bestD=Infinity;
                    for(let radius=1;radius<=7&&!best;radius++)
                        for(let oy=-radius;oy<=radius;oy++)for(let ox=-radius;ox<=radius;ox++){
                            const tx=targetX+ox,ty=targetY+oy;
                            if(botNav[ty]?.[tx]!==0)continue;
                            const d=ox*ox+oy*oy;
                            if(d<bestD){best=[tx,ty];bestD=d}
                        }
                    if(best)[targetX,targetY]=best;
                    else{targetX=botMapX;targetY=botMapY;}
                }

                let needsPath = !bot._path || !bot._path.length || bot._pathStep>=bot._path.length ||
                    (bot._lastTargetX!==targetX||bot._lastTargetY!==targetY)&&now-(bot._pathAt||0)>380 ||
                    now-(bot._pathAt||0)>2600;
                if(needsPath)bot._pathAt=now;
                if(needsPath){
                    const path=astar(botMapX,botMapY,targetX,targetY,botNav);
                    bot._path=path&&path.length>1?path:null;bot._lastTargetX=targetX;bot._lastTargetY=targetY;bot._lastStartX=botMapX;bot._lastStartY=botMapY;bot._pathStep=1;
                }
                if(netRole==='guest')continue;
                if(now<botReleaseAt){bot.vx=0;bot.vz=0;continue}

                let steerX=(botMapX+.5)*2+1,steerZ=(botMapY+.5)*2+1;
                if(bot._path&&bot._pathStep<bot._path.length){
                    const [cellX,cellY]=bot._path[bot._pathStep];steerX=cellX*2+1;steerZ=cellY*2+1;
                    if(Math.hypot(steerX-bot.mesh.position.x,steerZ-bot.mesh.position.z)<.45)bot._pathStep++;
                }
                const dx=steerX-bot.mesh.position.x,dz=steerZ-bot.mesh.position.z,distance=Math.hypot(dx,dz)||1;
                const maxSpeed=bot.baseSpeed*.01*bot.speedMult*(locked?1:.62),accel=locked?.010:.006;
                bot.vx+=dx/distance*accel;bot.vz+=dz/distance*accel;
                const velocity=Math.hypot(bot.vx,bot.vz);if(velocity>maxSpeed){bot.vx=bot.vx/velocity*maxSpeed;bot.vz=bot.vz/velocity*maxSpeed}
                // The nextbots deliberately move as if they are on ice: weak steering,
                // almost no friction and a wide carried slide through every turn.
                bot.vx*=.998;bot.vz*=.998;
                const tryX=bot.mesh.position.x+bot.vx,mapX=Math.floor((tryX-1)/2),mapY=Math.floor((bot.mesh.position.z-1)/2);
                const nextX=(tryX-1)/2, currentY=(bot.mesh.position.z-1)/2;
                const canBotOccupy=(x,y)=>{
                    const radius=.26;
                    if(navBlocked(x,y,radius)||floorBarrierAt(x,y,bot.floorY))return false;
                    return !IS_GARAGE||!garageCarBlocked(x,y,0,bot.floorY);
                };
                if(canBotOccupy(nextX,currentY))bot.mesh.position.x=tryX;else{bot.vx=0;bot._path=null;}
                const tryZ=bot.mesh.position.z+bot.vz,nextX2=(bot.mesh.position.x-1)/2,nextY2=(tryZ-1)/2;
                if(canBotOccupy(nextX2,nextY2))bot.mesh.position.z=tryZ;else{bot.vz=0;bot._path=null;}
                const botSurface=surfaceHeightAt((bot.mesh.position.x-1)/2,(bot.mesh.position.z-1)/2,bot.floorY);bot.floorY=IS_DOCKS?THREE.MathUtils.lerp(bot.floorY,botSurface,.18):botSurface;bot.mesh.position.y=BOT_CENTER_Y+bot.floorY;bot.backing.position.set(bot.mesh.position.x,BOT_CENTER_Y+bot.floorY,bot.mesh.position.z);if(bot.label)bot.label.position.set(bot.mesh.position.x,.55+bot.floorY,bot.mesh.position.z);
            }
            // Gentle separation keeps overlapping chasers visually and tactically distinct.
            if(performance.now()>=botReleaseAt) for(let i=0;i<bots.length;i++)for(let j=i+1;j<bots.length;j++){
                const a=bots[i].mesh.position,b=bots[j].mesh.position,dx=a.x-b.x,dz=a.z-b.z,d=Math.hypot(dx,dz);
                if(d>0&&d<3){const push=(3-d)*.04;a.x+=dx/d*push;a.z+=dz/d*push;b.x-=dx/d*push;b.z-=dz/d*push;}
            }
            if(netRole==='host'&&performance.now()>=botReleaseAt) for(const remote of remotePlayers.values()){
                if(!remote.alive)continue;
                const hit=bots.some(bot=>Math.abs(bot.floorY-remote.floorY)<2.5&&Math.hypot(bot.mesh.position.x-(remote.x*2+1),bot.mesh.position.z-(remote.y*2+1))<2.6);
                if(hit){remote.alive=false;remote.mesh.visible=false;roomSession.lan.broadcast('death',{id:remote.id});}
            }
        }

        // --- Render Loop ---
        function render() {
            if (isGameOver) return;
            if(wsClient)for(const remote of remotePlayers.values()){
                const f=.24;
                remote.mesh.position.x+=(remote.goalX*2+1-remote.mesh.position.x)*f;
                remote.mesh.position.y+=(remote.goalFloorY+(remote.usesAvatar?0:1)-remote.mesh.position.y)*f;
                remote.mesh.position.z+=(remote.goalY*2+1-remote.mesh.position.z)*f;
                remote.mesh.rotation.y+=(remote.goalDir+(remote.usesAvatar?Math.PI:0)-remote.mesh.rotation.y)*f;
                remote.x=remote.goalX;remote.y=remote.goalY;remote.floorY=remote.goalFloorY;remote.dir=remote.goalDir;
            }
            if (renderer && scene && camera) {
                renderer.render(scene, camera);
            }
        }

        function gameLoop() {
            update();
            render();
            requestAnimationFrame(gameLoop);
        }

        // --- Settings and UI ---
        function initUI() {
            // Load sensitivity from localStorage if present. Camera FOV is fixed at 95°.
            let storedSens = localStorage.getItem('sensitivity');
            if (storedSens !== null) {
                player.sensitivity = parseFloat(storedSens);
                sensSlider.value = player.sensitivity;
                sensValDisplay.innerText = player.sensitivity.toFixed(1);
            } else {
                sensSlider.value = player.sensitivity;
                sensValDisplay.innerText = player.sensitivity.toFixed(1);
            }
            // Close button for settings
            closeSettings.onclick = () => {
                settingsMenu.style.display = 'none';
            };
            sensSlider.oninput = (e) => {
                player.sensitivity = parseFloat(e.target.value);
                sensValDisplay.innerText = player.sensitivity.toFixed(1);
                localStorage.setItem('sensitivity', player.sensitivity);
            };
        }

        // --- INIT ---
        let gameStarted = false;
        function startGame() {
            if (gameStarted) return;
            gameStarted = true;
            if(netRole!=='solo')sessionStorage.setItem('nicos-session-playing','1');
            homeSpectating=false;
            document.body.classList.remove('menu-active');
            botReleaseAt=performance.now()+30000;roundEndsAt=botReleaseAt+180000;
            skipVotes.clear();skipVoteSent=false;skipVoteCount=0;skipVoteRequired=netRole==='host'?Math.ceil(connectedPlayerCount()*.75):1;updateSkipButton();
            // Hide start screen overlay
            const startScreen = document.getElementById('start-screen');
            if (startScreen) startScreen.style.display = 'none';
            // Hide game over overlay if present
            hideGameOverOverlay();
            // Show game container
            document.getElementById('game-container').style.display = '';
            // Start game loop
            requestAnimationFrame(gameLoop);
            gameTimer=0;timerDisplay.innerText='GET READY · 30';document.getElementById('mobile-controls').classList.add('active');
        }

        function lobbyStatus(message){document.getElementById('lobby-status').textContent=message||'';}
        function playerName(){return document.getElementById('player-name').value.trim();}
        function openPublicSocket(){
            if(!globalThis.NicoWebSocketClient){import('./nico-multiplayer-client.mjs').then(module=>{globalThis.NicoWebSocketClient=module.NicoWebSocketClient;openPublicSocket()}).catch(()=>lobbyStatus('Could not load the multiplayer client.'));return}
            if(!playerName()){lobbyStatus('Enter a username, or sign in to use your Rod Space account name.');document.getElementById('player-name').focus();return}
            lobbyStatus('Connecting to the public game server…');
            wsClient=new NicoWebSocketClient({url:'https://rod-space-cape-fighter.rodspace.workers.dev/api/multiplayer',room:`public-${MAP_ID}`,map:MAP_ID,name:playerName(),botCount:bots.length,
                onJoined:()=>{roomSession={client:wsClient};netRole='guest';localPeerId=wsClient.id;sessionStorage.setItem('nicos-session-role','guest');enterWaitingRoom();startGame()},
                onReconnected:()=>{localPeerId=wsClient.id;lobbyStatus('Reconnected to the public game server.')},
                onReconnecting:({attempt})=>lobbyStatus(`Connection interrupted. Reconnecting… (${attempt})`),
                onSnapshot:world=>{botReleaseAt=performance.now()+world.releaseIn;roundEndsAt=performance.now()+world.roundIn;skipVoteCount=world.skipVotes;skipVoteRequired=world.skipRequired;updateSkipButton();const self=world.players.find(p=>p.id===localPeerId);if(self){const predicted=wsClient.predictionFor(self);player.x=predicted?.x??self.x;player.y=predicted?.y??self.y;player.floorY=self.floorY;player.dir=self.dir;if(!self.alive&&!isGameOver)showGameOverOverlay()}
                    world.players.filter(p=>p.id!==localPeerId).forEach(p=>applyPlayerPacket(p.id,p,p.name));
                    world.bots.forEach((s,i)=>{const bot=bots[i];if(!bot)return;bot.mesh.position.set(s.x*2+1,BOT_CENTER_Y+s.floorY,s.y*2+1);bot.backing.position.copy(bot.mesh.position);if(bot.label)bot.label.position.set(bot.mesh.position.x,.55+s.floorY,bot.mesh.position.z)});
                    for(let i=world.bots.length;i<bots.length;i++)bots[i].mesh.visible=false;
                },
                onClose:()=>{wsClient=null;roomSession=null;netRole='solo';localPeerId=null;lobbyStatus('Connection interrupted. Return to the menu to reconnect.')}
            }).connect();
            roomSession={client:wsClient};netRole='guest';
        }
        async function openHostRoom(button){if(sessionStorage.getItem('nicos-multiplayer-mode')==='public'){openPublicSocket();return}if(!playerName()){lobbyStatus('Enter a username, or sign in to use your Rod Space account name.');document.getElementById('player-name').focus();return}try{button.disabled=true;lobbyStatus('Opening LAN lobby…');roomSession=await PartyRooms.createHost({game:LAN_GAME_KEY,name:playerName(),metadata:{map:MAP_ID},onStatus:lobbyStatus});sessionStorage.setItem('nicos-session-role','host');netRole='host';wireHostRoom(roomSession);enterWaitingRoom();
                if(sessionStorage.getItem('nicos-auto-start')==='1'||sessionStorage.getItem('nicos-session-playing')==='1'){
                    sessionStorage.removeItem('nicos-auto-start');
                    roomSession.lan.broadcast('start',{});
                    startGame();
                }
            }catch(error){lobbyStatus(error.message);button.disabled=false}}
        function showMenuPanel(id){
            document.querySelectorAll('.menu-panel').forEach(panel=>panel.classList.toggle('active',panel.id===id));
            document.getElementById('waiting-panel').style.display=id==='waiting-panel'?'block':'none';
            lobbyStatus('');
        }
        function renderWaitingPlayers(players){
            const list=document.getElementById('waiting-players');list.replaceChildren();
            players.forEach((entry,index)=>{const row=document.createElement('div');row.className='player-slot';const name=document.createElement('span');name.textContent=entry.name;const role=document.createElement('span');role.textContent=index===0?'HOST':'PLAYER';row.append(name,role);list.append(row)});
        }
        function broadcastLobby(){
            if(netRole!=='host'||!roomSession)return;
            const players=[{id:'host',name:playerName()},...Array.from(lobbyPlayers,(entry)=>({id:entry[0],name:entry[1]}))];
            renderWaitingPlayers(players);roomSession.lan.broadcast('lobby',{players});
        }
        function enterWaitingRoom(){
            showMenuPanel('waiting-panel');document.getElementById('waiting-code').textContent=sessionStorage.getItem('nicos-multiplayer-mode')==='public'?'ONLINE':'LAN';
            document.getElementById('room-start').style.display=netRole==='host'?'block':'none';document.getElementById('waiting-message').textContent=netRole==='host'?(sessionStorage.getItem('nicos-multiplayer-mode')==='public'?'Public room is open. Keep this page open so players can join.':'LAN lobby is open. Keep this page open so players can join.'):'Connected. Waiting for the host to start.';
            if(netRole==='host'){lobbyPlayers.clear();broadcastLobby()}else{renderWaitingPlayers([{name:roomSession?.room?.name||'Host'},{name:playerName()}]);roomSession.client.send?.('lobby-hello',{name:playerName()})}
            lobbyStatus('');
        }
        async function leaveWaitingRoom(){
            sessionStorage.removeItem('nicos-session-role');
            sessionStorage.removeItem('nicos-session-playing');
            sessionStorage.removeItem('nicos-auto-start');
            sessionStorage.removeItem('nicos-pending-room');
            sessionStorage.removeItem('nicos-random-game');
            sessionStorage.removeItem('nicos-public-match');
            sessionStorage.removeItem('nicos-multiplayer-mode');
            try{await roomSession?.stop?.();roomSession?.client?.close?.()}catch{}
            location.reload();
        }
        async function joinRoom(room,button){
            if(!playerName()){lobbyStatus('Enter a username, or sign in to use your Rod Space account name.');document.getElementById('player-name').focus();return}
            if(room.map&&room.map!==MAP_ID){sessionStorage.setItem('nicos-pending-room',room.id);sessionStorage.setItem('nicos-random-game','guest');sessionStorage.setItem('nicos-menu-panel',sessionStorage.getItem('nicos-multiplayer-mode')==='public'?'menu-multi':'menu-lan');const url=new URL(location.href);url.searchParams.set('map',room.map);location.href=url;return}
            try{button.disabled=true;lobbyStatus(sessionStorage.getItem('nicos-multiplayer-mode')==='public'?'Connecting to the public room…':'Connecting to the LAN lobby…');roomSession=await PartyRooms.join(room,{name:playerName(),onStatus:lobbyStatus});sessionStorage.setItem('nicos-session-role','guest');netRole='guest';localPeerId=roomSession.client.meta?.peerId||roomSession.peerRef?.id||null;remotePlayers.get(localPeerId)?.mesh.removeFromParent();remotePlayers.delete(localPeerId);wireGuestRoom(roomSession);sessionStorage.removeItem('nicos-pending-room');sessionStorage.removeItem('nicos-public-match');enterWaitingRoom()}catch(error){joiningLAN=false;lobbyStatus(error.message);button.disabled=false}
        }
        function setupRooms(){
            if(!globalThis.PartyRooms||roomsWatching)return;roomsWatching=true;
            PartyRooms.watch(activeRoomKey(),rooms=>{
                if(roomSession||joiningLAN)return;
                if(rooms.length){clearTimeout(publicHostTimer);publicHostTimer=0}
                const pendingRoom=sessionStorage.getItem('nicos-pending-room');
                const room=(pendingRoom&&rooms.find(entry=>entry.id===pendingRoom))||rooms[0];
                if(!room){
                    if(sessionStorage.getItem('nicos-public-match')==='1'){
                        lobbyStatus('No public server is running. Opening one…');
                        if(!publicHostTimer)publicHostTimer=setTimeout(()=>{
                            publicHostTimer=0;
                            if(!roomSession&&!joiningLAN&&sessionStorage.getItem('nicos-public-match')==='1'){
                                sessionStorage.removeItem('nicos-public-match');
                                openHostRoom(document.getElementById('online-start'));
                            }
                        },1500);
                    }else lobbyStatus(sessionStorage.getItem('nicos-multiplayer-mode')==='public'?'Looking for the public room…':'Looking for a LAN host on this Wi-Fi…');
                    return;
                }
                joiningLAN=true;
                const hiddenButton={disabled:false};
                joinRoom(room,hiddenButton);
            },()=>lobbyStatus('Room discovery failed. Check your internet connection and try again.'));
        }

        function init() {
            initThree();
            initUI();
            window.addEventListener('blur',()=>{setNicoMouseLock(false);Object.keys(keys).forEach(k=>keys[k]=false)});
            document.addEventListener('visibilitychange',()=>{if(document.hidden)setNicoMouseLock(false)});
            window.addEventListener('pagehide',()=>setNicoMouseLock(false));
            initTouchControls();
            resize();
            window.addEventListener('resize', resize);
            window.addEventListener('keydown', handleKeyDown);
            window.addEventListener('keyup', handleKeyUp);
            window.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('pointerlockchange', updateLockStatus);
            const playerNameField=document.getElementById('player-name'),savedName=localStorage.getItem('nicos-player-name');if(savedName)playerNameField.value=savedName;window.RodSpaceAccounts?.bindNameInput(playerNameField);
            playerNameField.addEventListener('input',event=>localStorage.setItem('nicos-player-name',event.target.value));
            renderKeybinds();
            const menuSensitivity=document.getElementById('menu-sens-slider');menuSensitivity.value=player.sensitivity;menuSensitivity.oninput=event=>{player.sensitivity=parseFloat(event.target.value);sensSlider.value=event.target.value;sensValDisplay.textContent=player.sensitivity.toFixed(1);localStorage.setItem('sensitivity',player.sensitivity)};
            const restoredPanel=sessionStorage.getItem('nicos-menu-panel');if(restoredPanel){sessionStorage.removeItem('nicos-menu-panel');showMenuPanel(restoredPanel)}
            const menuMain=document.getElementById('menu-main');
            const disconnectButton=document.createElement('button');
            disconnectButton.id='disconnect-room';disconnectButton.textContent='DISCONNECT';
            disconnectButton.style.display='none';
            disconnectButton.onclick=leaveWaitingRoom;
            menuMain.querySelector('.menu-stack').append(disconnectButton);
            setInterval(()=>{disconnectButton.style.display=roomSession&&netRole!=='solo'?'block':'none'},800);
            document.getElementById('open-solo').onclick=()=>showMenuPanel('menu-solo');
            document.getElementById('open-lan').onclick=()=>showMenuPanel('menu-lan');
            document.getElementById('open-online').onclick=()=>showMenuPanel('menu-multi');
            document.getElementById('open-menu-settings').onclick=()=>showMenuPanel('menu-settings');
            document.querySelectorAll('.menu-back').forEach(button=>button.onclick=()=>showMenuPanel(button.dataset.target||'menu-main'));
            skipCountdown.onclick=()=>{
                if(performance.now()>=botReleaseAt)return;
                if(netRole==='solo'){releaseBotsEarly();return}
                skipVoteSent=true;
                if(netRole==='host'){skipVotes.add('host');checkSkipVote()}
                else if(roomSession)roomSession.client.send('skip-vote',{});
                updateSkipButton();
            };
            document.getElementById('solo-start').onclick=()=>queueRandomGame('solo');
            document.getElementById('lan-host').onclick=()=>{sessionStorage.setItem('nicos-multiplayer-mode','lan');queueRandomGame('host')};
            document.getElementById('lan-join').onclick=()=>{sessionStorage.setItem('nicos-multiplayer-mode','lan');queueRandomGame('guest')};
            document.getElementById('online-start').onclick=()=>{sessionStorage.setItem('nicos-multiplayer-mode','public');queueRandomGame('public')};
            document.getElementById('room-start').onclick=()=>{if(netRole!=='host'||gameStarted)return;roomSession.lan.broadcast('start',{});startGame()};
            document.getElementById('room-leave').onclick=leaveWaitingRoom;
            const pendingRandomGame=sessionStorage.getItem('nicos-random-game');
            if(pendingRandomGame){
                sessionStorage.removeItem('nicos-random-game');
                if(pendingRandomGame==='solo'){sessionStorage.removeItem('nicos-multiplayer-mode');netRole='solo';startGame()}
                else if(pendingRandomGame==='public'){
                    sessionStorage.setItem('nicos-multiplayer-mode','public');
                    showMenuPanel('menu-multi');openPublicSocket();
                }
                else if(pendingRandomGame==='guest'){
                    showMenuPanel(sessionStorage.getItem('nicos-multiplayer-mode')==='public'?'menu-multi':'menu-lan');
                    if(globalThis.PartyRooms)setupRooms();else addEventListener('partyroomsready',setupRooms,{once:true});
                }else{
                    showMenuPanel(sessionStorage.getItem('nicos-multiplayer-mode')==='public'?'menu-multi':'menu-lan');
                    const launchHost=()=>openHostRoom(document.getElementById('lan-host'));
                    if(globalThis.PartyRooms)launchHost();else addEventListener('partyroomsready',launchHost,{once:true});
                }
            }else if(sessionStorage.getItem('nicos-session-role')==='host'){
                showMenuPanel(sessionStorage.getItem('nicos-multiplayer-mode')==='public'?'menu-multi':'menu-lan');
                const reconnect=()=>openHostRoom(document.getElementById('lan-host'));
                if(globalThis.PartyRooms)reconnect();else addEventListener('partyroomsready',reconnect,{once:true});
            }else if(sessionStorage.getItem('nicos-session-role')==='guest'&&sessionStorage.getItem('nicos-multiplayer-mode')==='public'){
                showMenuPanel('menu-multi');openPublicSocket();
            }else if(sessionStorage.getItem('nicos-session-role')==='guest'){
                showMenuPanel(sessionStorage.getItem('nicos-multiplayer-mode')==='public'?'menu-multi':'menu-lan');
                if(globalThis.PartyRooms)setupRooms();else addEventListener('partyroomsready',setupRooms,{once:true});
            }else if(IS_PHONE){
                sessionStorage.setItem('nicos-multiplayer-mode','lan');
                showMenuPanel('menu-lan');
                document.getElementById('lan-host').style.display='none';
                if(globalThis.PartyRooms)setupRooms();else addEventListener('partyroomsready',setupRooms,{once:true});
            }
        }
        init();
