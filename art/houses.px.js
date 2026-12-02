pal({
  k:"#212226", t:"#312b29", b:"#523c33", c:"#754f36", d:"#a9794a", e:"#c7a475",
  j:"#30383a", s:"#414843", S:"#565b50", M:"#747665",
  a:"#cf7441", A:"#e9a158", Y:"#ffd48a", W:"#fff0b5",
  l:"#3c352d", L:"#5e4937", P:"#8f6c49", v:"#3f3330", V:"#564338", U:"#846446",
  n:"#494137", H:"#645640", q:"#8e7a55", R:"#76513d", r:"#956848", T:"#b68960",
  o:"#494837", O:"#676247", u:"#9b8657", f:"#ca8c5f",
  m:"#26372e", g:"#3e513b", h:"#566947", G:"#788553", p:"#999653", y:"#c1a968",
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

const tiles = ["jSsM", "mSoh", "tlLP", "tvVU", "tVRr", "tnHq", "toOu", "mgGh"];
const walls = ["tbcd", "tlLP", "tbRc", "tnHq", "tbLd", "tLVr", "tvVU", "tbcP"];
const houseSize = 64;
const framesPerAtlas = 65;

function windowFrame(c,x,y,w,h,arch = false) {
  if(arch) {
    c.poly([x-1,y+h,x-1,y+1,x+1,y-2,x+w-2,y-2,x+w,y+1,x+w,y+h],"t");
  } else {
    c.rect(x-1,y-1,w+2,h+2,"t");
  }
  c.rect(x,y,w,h,"a");
  c.rect(x+1,y+1,w-2,h-2,"A");
  c.rect(x+1,y+1,Math.max(1,w-3),Math.max(1,h-3),"Y");
  c.hline(x+1,y+1,w-2,"W");
  if (w>4) c.vline(x+Math.floor(w/2),y,h,"b");
  if (h>5) c.hline(x,y+Math.floor(h/2),w,"b");
  c.hline(x-2,y+h,w+4,"d");
  c.hline(x-1,y+h+1,w+2,"c");
}

function roofShape(kind,x,y,w,peak,lean) {
  const mid=x+Math.round(w/2)+lean;
  const end=x+w;
  const high=y-peak;
  switch(kind) {
    case "hip": return [x,y,x+8,high+2,x+13,high,end-11,high+1,end-5,y-6,end,y];
    case "shed": return [x,y,x+5,high+1,x+8,high,end-6,high+5,end,y];
    case "turret": return [x,y,x+5,y-6,mid-6,high+7,mid,high,mid+6,high+6,end-4,y-5,end,y];
    case "spire": return [x,y,x+7,y-6,mid-3,high+6,mid,high,mid+3,high+5,end-6,y-5,end,y];
    case "gambrel": return [x,y,x+6,high+8,mid-2,high+1,mid+3,high,end-5,high+7,end,y];
    case "round": return [x,y,x+3,y-8,x+9,high+4,mid-3,high,mid+6,high+1,end-8,high+5,end-2,y-7,end,y];
    default: return [x,y,x+6,y-4,mid-3,high+2,mid,high,mid+5,high+3,end-6,y-4,end,y];
  }
}

function moss(c,x,y,width,random) {
  c.poly([x,y+1,x+2,y-1,x+4,y-1,x+5,y-3,x+width-5,y-2,x+width-3,y,
    x+width-1,y,x+width,y+2,x+width-4,y+3,x+width-7,y+2,x+4,y+4,x+2,y+3],"m");
  c.hline(x+2,y,width-4,"g");
  c.hline(x+4,y-1,width-7,"h");
  for (let i=0; i<width-3; i+=2) {
    const height = random() > .55 ? -1 : 1;
    const tint = random() > .82 ? "p" : (height<0 ? "G" : "h");
    c.hline(x+2+i,y+height,i%3 ? 1 : 2,tint);
  }
}

function vine(c,x,y,length,random) {
  let stem = x;
  for (let step=0; step<length; step+=2) {
    stem += random() < .51 ? -1 : 1;
    c.vline(stem,y+step,3,"m");
    const side = step%4 ? 1 : -1;
    c.hline(stem-1+side,y+step+1,3,"g");
    c.px(stem+side,y+step,"h");
    if (random()>.65) c.px(stem+side,y+step-1,"G");
  }
}

function roof(c,design,x,y,w,peak,depth, palette, seed) {
  const [shadow,base,highlight,edge] = palette;
  const random = c.rng(seed*41+17);
  const lean = (seed%5)-2;
  const front=roofShape(design.kind,x,y,w,peak,lean);
  const tipX=design.kind==="hip" ? x+w-13 : x+Math.floor(w/2)+lean;
  const tipY=y-peak+(design.kind==="shed" ? 3 : 0);
  c.poly([tipX,tipY,tipX+depth,tipY-3,x+w+depth,y-3,x+w,y,x+w-3,y-2],"k");
  c.poly([tipX,tipY+1,tipX+depth-1,tipY-2,x+w+depth-1,y-4,x+w-1,y-1],shadow);
  c.line(tipX+2,tipY,tipX+depth-1,tipY-2,highlight);
  c.line(x+w-1,y-1,x+w+depth-2,y-4,base,2);
  c.poly(front,"k");
  const inner=roofShape(design.kind,x+1,y-1,w-2,peak-2,lean);
  c.poly(inner,base);
  c.clip(inner, () => {
    const mid = x+Math.floor(w/2)+lean;
    c.poly([mid,y-peak,mid+4,y-peak+4,x+w-2,y,x+w*.37,y],shadow);
    for (let row=y-peak+3;row<y;row+=4) {
      c.hline(x,row,w,shadow);
      for (let col=x+((row+seed)%7)-3;col<x+w;col+=7) {
        const trim = 3+Math.floor(random()*3);
        c.hline(col,row+1,trim,col<mid+(y-row)*.34 ? highlight : base);
        c.vline(col+trim,row+1,2,shadow);
      }
    }
    c.line(x+1,y-1,mid,y-peak+2,highlight);
    c.line(x+7,y-5,mid-4,y-peak+5,edge);
    moss(c,mid-8,y-peak+5,12+seed%7,random);
    if (w>25) moss(c,x+Math.floor(w*.64),y-8,8+seed%4,random);
  });
  c.line(x,y,x+w,y,"k",2);
  c.hline(x+3,y-1,Math.floor(w*.51),highlight);
  c.hline(x+6,y+1,w-9,shadow);
  if (w>24) {
    const mossX = x+4+(seed%4);
    moss(c,mossX,y-2,8+(seed%7),random);
    vine(c,mossX+3,y,4+(seed%5),random);
    if (seed%3!==1) {
      const edgeX = x+w-12;
      moss(c,edgeX,y-1,10+(seed%4),random);
      vine(c,edgeX+5,y+1,3+(seed%7),random);
    }
  }
}

function drawHouse(c,design,id,village) {
  const mix = id * 131 + Math.floor(id / 9) * 29 + village * 73;
  const random = c.rng(mix);
  const color=tiles[(mix + Math.floor(id / 8)) % tiles.length];
  const [wallDark,wallBase,wallLight,wallTop]=walls[(mix + Math.floor(id / 11)) % walls.length];
  const foot=60;
  const eave=foot-design.h;
  const x=Math.floor((houseSize - design.w - design.depth)/2);
  const right=x+design.w;
  const middle=x+Math.round(design.w/2);
  const depth=design.depth;
  const doorX=design.church ? middle-4 : x+5+(mix%3)*3;

  c.ellipse(31,61,Math.min(28,(design.w+depth)/2+2),2,"t");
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
    c.hline(chimney+1,top+3,3,"P");
    c.hline(chimney+1,top+6,5,"t");
    c.hline(chimney+3,top+10,3,"t");
  }
  c.poly([right-1,eave,right+depth,eave-4,right+depth,foot-4,right,foot,right-1,foot],"k");
  c.poly([right,eave+1,right+depth-1,eave-2,right+depth-1,foot-5,right,foot-2],wallDark);
  for (let y=eave+4;y<foot-3;y+=4) {
    c.line(right+1,y,right+depth-1,y-3,wallBase);
    c.hline(right+2+(y%3),y-1,2,wallLight);
  }
  c.poly([x,eave,right,eave,right,foot-1,right-5,foot,x+3,foot,x,foot-2],"k");
  c.rect(x+2,eave+2,design.w-3,design.h-4,wallLight);
  c.rect(x+3,eave+2,design.w-3,3,wallDark);
  for (let row=eave+6;row<foot-2;row+=4) {
    c.hline(x+3,row,design.w-5,wallBase);
    const boardJoint=x+7+Math.floor(random()*Math.max(1,design.w-14));
    c.vline(boardJoint,row-2,2,wallBase);
    if ((row+id)%3===0) {
      const glowX=x+5+Math.floor(random()*Math.max(1,design.w-13));
      c.hline(glowX,row-1,3+(row%3),wallTop);
    }
  }
  c.line(x+1,eave+2,x+4,foot-3,wallDark,4);
  c.line(x+1,eave+5,x+3,foot-5,wallTop);
  c.line(right-4,eave+2,right-2,foot-3,wallDark,4);
  c.line(right-5,eave+4,right-4,foot-4,wallBase);
  c.line(x+4,eave+design.h/2,x+10,eave+4,wallBase,2);
  c.line(x+4,eave+design.h/2-1,x+9,eave+4,wallTop);
  c.px(x+3,foot-7,wallTop);
  c.px(x+2,eave+9,wallLight);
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
    c.vline(middle,eave-design.peak-4,6,"d");
    c.hline(middle-2,eave-design.peak-2,5,"e");
    c.px(middle,eave-design.peak-2,"Y");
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
      for(let sx=x+3;sx<right;sx+=4) c.vline(sx,foot-11,4,sx%3 ? "c" : "d");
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
  c.rect(lampX-1,foot-12,4,5,"t");
  c.rect(lampX,foot-11,2,3,"A");
  c.px(lampX,foot-10,"W");
  c.px(lampX,foot-13,"d");
  moss(c,x-4,foot-4,9+(mix%4),random);
  moss(c,right+(mix%3)-3,foot-5,7+(mix%5),random);
  if (mix%5<3) vine(c,right+depth-2,eave+8,6+(mix%5),random);
  c.px(x-1,foot-5,mix%2?"f":"p");
  if (mix%7<3) c.px(right+3,foot-7,mix%2?"A":"y");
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
