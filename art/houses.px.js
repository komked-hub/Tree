pal({
  k:"#191724", t:"#322433", b:"#604138", c:"#976649", d:"#c29566", e:"#deb88a",
  j:"#344052", s:"#4f5968", S:"#687782", M:"#86919b", g:"#405946", h:"#638264",
  G:"#91a86a", a:"#e0824c", A:"#f3ab62", Y:"#ffd887", W:"#fff0b1",
  l:"#673f4e", L:"#9b5d67", P:"#c78280", v:"#574561", V:"#795d7c", U:"#a18097",
  n:"#344759", H:"#597589", q:"#94aaba", R:"#795043", r:"#a46a4b", T:"#c88d61",
  o:"#66573c", O:"#8d7d4d", u:"#b29c62", f:"#d58c80"
});

const elevations = [
  {w:34,h:24,peak:21,depth:8,kind:"gable",chimney:1,bay:1},
  {w:32,h:21,peak:18,depth:10,kind:"hip",chimney:1,porch:1},
  {w:26,h:29,peak:20,depth:7,kind:"turret",tall:1,bay:1},
  {w:42,h:21,peak:14,depth:8,kind:"gable",annex:1,porch:1},
  {w:33,h:18,peak:17,depth:10,kind:"round",chimney:1,flowers:1},
  {w:23,h:26,peak:23,depth:8,kind:"spire",annex:1,church:1},
  {w:33,h:30,peak:15,depth:7,kind:"hip",tall:1,balcony:1},
  {w:35,h:24,peak:19,depth:9,kind:"gambrel",chimney:1,flowers:1},
  {w:30,h:23,peak:18,depth:8,kind:"gable",balcony:1,annex:1},
  {w:39,h:25,peak:12,depth:8,kind:"shed",chimney:1,porch:1},
  {w:32,h:25,peak:21,depth:8,kind:"gambrel",tall:1,flowers:1},
  {w:35,h:20,peak:17,depth:9,kind:"round",annex:1,porch:1},
  {w:25,h:30,peak:21,depth:8,kind:"spire",church:1,balcony:1},
  {w:40,h:23,peak:14,depth:9,kind:"hip",chimney:1,bay:1},
  {w:30,h:26,peak:21,depth:7,kind:"gable",tall:1,chimney:1},
  {w:27,h:24,peak:23,depth:7,kind:"turret",church:1,flowers:1},
  {w:36,h:25,peak:12,depth:10,kind:"shed",annex:1,porch:1},
  {w:35,h:27,peak:16,depth:9,kind:"gambrel",balcony:1},
  {w:30,h:20,peak:19,depth:10,kind:"gable",bay:1,flowers:1},
  {w:37,h:21,peak:18,depth:9,kind:"hip",annex:1,chimney:1}
];

const tiles = ["jSsM","tgGh","tlLP","tvVU","tRrT","tnHq","toOu","kgGh"];
const walls = ["tbcd","tjSM","tRrT","tnHq","tlLP","tbon","tvVU","tbde"];
const houseSize = 64;
const framesPerAtlas = 65;

function windowFrame(c,x,y,w,h,arch = false) {
  c.rect(x-1,y-1,w+2,h+2,"k");
  if(arch) {
    c.rect(x-1,y-2,2,2,"_");
    c.rect(x+w-1,y-2,2,2,"_");
    c.hline(x+1,y-2,w-2,"k");
  }
  c.rect(x,y,w,h,"a");
  c.rect(x+1,y+1,w-2,h-2,"Y");
  c.vline(x+1,y+1,h-2,"W");
  c.vline(x+Math.floor(w/2),y,h,"b");
  if(h>5) c.hline(x,y+Math.floor(h/2),w,"b");
  c.hline(x-2,y+h,w+4,"c");
}

function roofShape(kind,x,y,w,peak) {
  const mid=x+Math.round(w/2);
  const end=x+w;
  const high=y-peak;
  switch(kind) {
    case "hip": return [x,y,x+8,high, end-10,high, end,y];
    case "shed": return [x,y,x+6,high,end-5,high+5,end,y];
    case "turret": return [x,y,x+4,y-7,mid-5,high+7,mid,high,mid+5,high+7,end-4,y-7,end,y];
    case "spire": return [x,y,x+6,y-6,mid-2,high+4,mid,high,mid+2,high+4,end-6,y-6,end,y];
    case "gambrel": return [x,y,x+5,y-peak+7,mid,high,end-5,y-peak+7,end,y];
    case "round": return [x,y,x+2,y-8,x+9,high+3,mid,high,end-9,high+3,end-2,y-8,end,y];
    default: return [x,y,mid,high,end,y];
  }
}

function roof(c,design,x,y,w,peak,depth, palette, seed) {
  const [shadow,base,highlight,edge] = palette;
  const front=roofShape(design.kind,x,y,w,peak);
  const tipX=front[front.length-4], tipY=front[front.length-3];
  c.poly([tipX,tipY,tipX+depth,tipY-3,x+w+depth,y-3,x+w,y,x+w-3,y-2],"k");
  c.poly([tipX,tipY+1,tipX+depth-1,tipY-2,x+w+depth-1,y-4,x+w-1,y-1],shadow);
  c.poly(front,"k");
  const inner=roofShape(design.kind,x+2,y-1,w-4,peak-2);
  c.poly(inner,base);
  c.clip(inner, () => {
    for(let row=y-peak+3;row<y;row+=4) {
      c.hline(x,row,w,shadow);
      c.hline(x,row+1,w,highlight);
      for(let col=x+((row+seed)%11);col<x+w;col+=8) c.vline(col,row+1,2,shadow);
    }
    c.line(x,y+1,x+Math.floor(w/2),y-peak,edge,2);
  });
  c.hline(x,y,w+1,"k");
  c.hline(x+2,y-1,w-3,highlight);
  c.hline(x+4,y+1,w-8,shadow);
}

function drawHouse(c,design,id,village) {
  const mix = id * 131 + Math.floor(id / 9) * 29 + village * 73;
  const color=tiles[(mix + Math.floor(id / 8)) % tiles.length];
  const [wallDark,wallBase,wallLight,wallTop]=walls[(mix + Math.floor(id / 11)) % walls.length];
  const foot=60;
  const eave=foot-design.h;
  const x=Math.floor((houseSize - design.w - design.depth)/2);
  const right=x+design.w;
  const middle=x+Math.round(design.w/2);
  const depth=design.depth;
  const doorX=design.church ? middle-4 : x+5+(mix%3)*3;

  c.ellipse(31,61,Math.min(28,(design.w+depth)/2+2),2,"k");
  if(design.annex) {
    c.rect(right-1,foot-16,16,16,"k");
    c.rect(right,foot-14,13,11,wallBase);
    roof(c,{kind:"shed"},right-4,foot-14,17,9,3,color,id);
    windowFrame(c,right+4,foot-11,5,5);
    c.hline(right,foot-3,12,wallDark);
  }
  if(design.chimney || mix%7===0) {
    const chimney=right-1;
    const top=Math.max(6,eave-design.peak+3+(mix%5));
    c.rect(chimney,top,8,eave-top,"k");
    c.rect(chimney+1,top+1,6,eave-top-1,(mix%2 ? "R" : "s"));
    c.hline(chimney-1,top,10,"k");
    c.hline(chimney,top+2,8,(mix%2 ? "r" : "S"));
    c.hline(chimney+1,top+6,5,"t");
    c.hline(chimney+3,top+10,3,"t");
  }
  c.poly([right-1,eave,right+depth,eave-4,right+depth,foot-4,right,foot,right-1,foot],"k");
  c.poly([right,eave+1,right+depth-1,eave-2,right+depth-1,foot-5,right,foot-2],wallDark);
  for(let y=eave+4;y<foot-3;y+=4) c.line(right+1,y,right+depth-1,y-3,wallBase);
  c.rect(x,eave,design.w+1,design.h+1,"k");
  c.rect(x+2,eave+2,design.w-3,design.h-4,wallBase);
  c.rect(x+3,eave+3,design.w-6,design.h-6,wallLight);
  c.vline(x+3,eave+2,design.h-5,wallTop);
  c.vline(x+5,eave+3,design.h-6,wallBase);
  c.vline(right-4,eave+4,design.h-7,wallBase);
  for(let y=eave+5;y<foot-3;y+=4) {
    c.hline(x+4,y,design.w-7,wallBase);
    if(mix%3===0) {
      for(let sx=x+5+y%3*3;sx<right-5;sx+=8) c.vline(sx,y-2,2,wallBase);
    }
  }
  c.hline(x+1,foot-3,design.w-1,wallDark);
  c.hline(x+2,foot-2,design.w-3,wallBase);
  for(let sx=x+4;sx<right-1;sx+=7) c.vline(sx,foot-3,3,wallDark);
  roof(c,design,x-3,eave,design.w+6,design.peak,depth,color,id);

  const doorW=design.church?10:8;
  const doorH=design.church?16:12;
  c.rect(doorX-1,foot-doorH,doorW+2,doorH,"k");
  c.hline(doorX+1,foot-doorH-1,doorW-2,"k");
  c.rect(doorX,foot-doorH+2,doorW,doorH-3,"b");
  c.hline(doorX+1,foot-doorH+1,doorW-2,"c");
  c.vline(doorX+1,foot-doorH+3,doorH-4,"d");
  c.vline(doorX+doorW-2,foot-doorH+3,doorH-4,"c");
  c.rect(doorX+2,foot-doorH+3,doorW-4,3,design.church?"Y":"A");
  c.px(doorX+doorW-3,foot-5,"Y");
  c.hline(doorX-2,foot-1,doorW+3,"d");
  c.hline(doorX-3,foot,doorW+6,"b");
  c.hline(doorX-3,foot+1,doorW+6,"c");

  if(design.church) {
    windowFrame(c,middle-2,eave-10,5,7,true);
    c.hline(middle-2,eave-design.peak-2,5,"d");
    c.vline(middle,eave-design.peak-4,6,"Y");
  } else {
    const wx=right-(design.bay ? 14:12);
    const wy=foot-(design.tall ? 20:15);
    windowFrame(c,wx,wy, design.bay ? 10:7, design.bay ? 9:7, design.kind==="round");
    if(design.tall || design.kind==="gable" || design.kind==="gambrel") {
      windowFrame(c,middle-2,eave-(mix%3===0 ? 9:7),5,5,true);
    }
    if(design.balcony) {
      c.hline(x+2,foot-8,design.w-2,"k");
      c.hline(x+2,foot-10,design.w-2,"d");
      for(let sx=x+3;sx<right;sx+=4)c.vline(sx,foot-11,4,"c");
    }
    if(design.flowers || mix%4===0) {
      c.hline(wx-2,wy+9,12,"b");
      for(let sx=wx;sx<wx+8;sx+=2) {
        c.px(sx,wy+8,"G");
        if (sx%3!==0)c.px(sx,wy+7,(id%2?"f":"A"));
      }
    }
  }
  if(depth>7) windowFrame(c,right+3,eave+9,3,5);
  if(design.porch) {
    c.hline(x-1,foot-9,13,wallDark);
    c.hline(x-1,foot-10,13,color[2]);
    c.vline(x,foot-9,6,wallLight);
  }
  const lampX=Math.min(right-1,doorX+doorW+2);
  c.rect(lampX,foot-10,2,3,"Y");
  c.px(lampX,foot-11,"b");
  if (mix%5<3) {
    c.rect(x-2,foot-2,4,2,"g");
    c.hline(x-2,foot-3,3,"h");
    c.px(x-1,foot-4,id%2?"f":"G");
  }
}

for (const [village, theme] of ["forest", "prayer"].entries()) {
  const atlasCount = theme === "forest" ? 13 : 6;
  const spriteName = index => theme === "forest" && index >= 390
    ? "forest-house-" + (index + 1)
    : "house-" + String(village*390 + index + 1).padStart(3,"0");
  for (let index=0;index<atlasCount*framesPerAtlas;index++) {
    const id = theme === "forest" && index >= 390 ? 780 + index : village*390 + index + 1;
    const variation = (index % 10 + Math.floor(index/10)*3) % 10;
    const design = elevations[village*10 + variation];
    sprite(spriteName(index), {w:houseSize,h:houseSize},
      c => drawHouse(c,design,id,village));
  }
  for(let atlas=0;atlas<atlasCount;atlas++) {
    const frames=Array.from({length:framesPerAtlas},(_,offset)=>{
      return stamp(spriteName(atlas*framesPerAtlas+offset),(offset%13)*houseSize,Math.floor(offset/13)*houseSize);
    });
    scene(theme + "-homes-" + (atlas+1), {w:13*houseSize,h:5*houseSize}, ...frames);
  }
}
