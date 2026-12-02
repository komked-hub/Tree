include("houses.px.js");

pal({
  N:"#0c1121", S:"#151c32", M:"#222843", Q:"#343651", F:"#454363", E:"#5b5572",
  a:"#121f2c", b:"#192b38", c:"#263d45", d:"#34504d", e:"#476354", f:"#62805f",
  k:"#201827", t:"#302232", u:"#48313a", v:"#60413e", w:"#795441", x:"#99704c",
  g:"#162d34", G:"#234840", h:"#356052", H:"#4b775b", j:"#669267", J:"#88a66d",
  p:"#b1ab75", P:"#d0c08b", m:"#835e83", B:"#bd7e87", D:"#58799c",
  L:"#97634e", A:"#f1b363", Y:"#f8d78e", W:"#fff0b3", Z:"#eb8b55",
  s:"#171b2d", r:"#281d2b", l:"#745d58", I:"#ab7760", O:"#d48e70"
});

const width = 384;
const height = 320;
const landings = [[101,60],[264,52],[62,113],[319,105],[139,155],[258,163],
  [81,213],[309,219],[143,269],[247,271]];
const winding = [
  [193,322,184,288,205,256,216,225,202,187,181,149,185,112,207,83,210,57,196,28,205,-6],
  [189,159,164,135,133,128,104,127,74,112,36,100,-5,93],
  [189,112,239,111,261,104,294,99,319,105,353,91,385,80],
  [205,196,227,169,258,161,298,160,327,144,369,143,392,127],
  [205,222,165,198,128,193,101,197,81,213,46,223,-6,207],
  [208,248,242,233,270,230,306,219,339,220,363,210,391,203],
  [199,280,170,259,143,269,111,288,78,283,48,268,5,270,-10,263],
  [189,313,215,286,247,271,280,279,305,283,338,269,390,272],
  [209,61,175,55,139,50,101,60,72,47,55,28,23,26,-9,15],
  [207,80,229,60,264,52,287,62,318,47,336,24,368,14,393,14],
  [185,173,163,152,139,155,123,156,109,153,94,151,68,153],
  [211,40,233,28,266,20,298,26,318,20],
  [159,131,139,108,132,91,106,80,78,81,56,70,15,76],
  [233,232,235,206,243,198,260,194,282,192,299,176]
];

const canopyGroups = [
  [-10,10,31,17],[25,15,39,17],[65,25,34,16],[115,41,21,11],[149,9,31,14],
  [196,2,28,12],[232,10,26,13],[283,11,34,20],[325,15,28,10],[368,7,45,20],
  [368,65,29,12],[345,78,26,12],[10,80,26,14],[37,89,27,15],[114,81,16,9],
  [140,104,20,12],[167,124,16,9],[363,126,35,15],[40,135,21,10],[8,148,24,13],
  [310,142,26,12],[351,163,33,15],[380,197,31,15],[39,182,27,13],[9,205,29,11],
  [117,185,20,11],[277,193,19,10],[218,207,15,11],[56,249,36,15],[385,248,35,14],
  [104,280,26,12],[281,278,22,11],[13,267,28,13],[347,258,29,11]
];

function chain(c, points, widths, color, ox = 0, oy = 0) {
  for (let i = 0; i < points.length - 2; i += 2) {
    c.line(points[i] + ox, points[i+1] + oy, points[i+2] + ox, points[i+3] + oy,
      color, widths[Math.min(i / 2, widths.length - 1)]);
  }
}

function bush(c, x, y, rx, ry, random, blooming) {
  c.ellipse(x, y + 3, rx, ry, "g");
  c.ellipse(x - 2, y, rx - 1, Math.max(4, ry - 2), "G");
  for (const [dx,dy] of [[-.72,-.2],[-.39,-.65],[.12,-.72],[.61,-.39],[.79,.15]]) {
    const lx=x+Math.round(rx*dx), ly=y+Math.round(ry*dy);
    const lw=Math.max(3,Math.round(rx*.29)), lh=Math.max(3,Math.round(ry*.51));
    c.ellipse(lx,ly+1,lw,lh,"g");
    c.ellipse(lx-1,ly,lw-1,lh-1,"G");
    c.hline(lx-2,ly-1,4,dy<-.3?"H":"h");
  }
  for (let i = 0; i < rx * 1.3; i++) {
    const dx = Math.round((random() * 2 - 1) * (rx - 3));
    const dy = Math.round((random() * 2 - 1) * (ry - 2));
    if ((dx / rx) ** 2 + (dy / ry) ** 2 > 0.82) continue;
    const ink = dy < 1 ? "hHj" : "Ghh";
    const shade = ink[Math.floor(random() * ink.length)];
    const xx = x + dx;
    const yy = y + dy;
    c.hline(xx - 2, yy, 6, shade);
    c.hline(xx, yy - 1, 4, shade);
    c.hline(xx - 1, yy + 1, 4, shade);
    if (random() < 0.44 && dy < 2) c.hline(xx, yy - 1, 2, blooming ? "J" : "H");
    if (blooming && random() < 0.12) {
      c.px(xx + 1, yy - 1, "P");
      c.px(xx + 2, yy, random() < .4 ? "B" : "A");
    }
  }
}

function platform(c, x, y, id) {
  const random = c.rng(102 + id);
  c.poly([x-30,y+1,x-27,y-3,x-12,y-5,x+9,y-5,x+30,y-2,x+31,y+2,
    x+27,y+7,x+13,y+9,x-3,y+12,x-24,y+8], "k");
  c.poly([x-28,y+1,x-19,y-3,x+14,y-4,x+29,y-1,x+26,y+4,x+7,y+8,x-15,y+7], "v");
  c.hline(x-24,y-2,48,"x");
  c.hline(x-20,y+1,46,"w");
  for (let i = 0; i < 17; i++) {
    const px = x - 28 + Math.floor(random()*56);
    const py = y - 2 + Math.floor(random()*4);
    c.hline(px,py,2+Math.floor(random()*5),"hHj"[i%3]);
    if (i%5 === 0) c.px(px,py-2, id%2 ? "J" : "A");
  }
  for (const [offset, length] of [[-22,13],[15,12],[21,8]]) {
    c.vline(x+offset,y+4,length,"G");
    c.hline(x+offset-1,y+8,3,"H");
    c.px(x+offset,y+length,"j");
  }
}

function lantern(c, x, y, length, bright = "Y") {
  c.vline(x,y,length,"w");
  const bottom = y + length;
  c.hline(x-2,bottom,5,"k");
  c.rect(x-2,bottom+1,5,5,"L");
  c.rect(x-1,bottom+1,3,4,bright);
  c.px(x-1,bottom+2,"W");
  c.hline(x-3,bottom+5,7,"Z");
  c.hline(x-2,bottom+6,5,"r");
}

scene("night", {w:width,h:height}, c => {
  c.grad(0,0,width,height,"NSMQF","v",0.36);
  const random = c.rng(632);
  for (let i=0;i<135;i++) {
    const x = Math.floor(random()*width);
    const y = Math.floor(random()*224);
    c.px(x,y, i%9===0 ? "P" : "E");
    if (i%23===0) {
      c.hline(x-1,y,3,"p");
      c.vline(x,y-1,3,"P");
    }
  }
  c.circ(293,51,25,"Q");
  c.circ(293,51,21,"E");
  c.circ(293,51,17,"P");
  c.circ(296,49,11,"Y");
  c.circ(301,44,14,"Q");
  c.circ(303,40,13,"M");
  c.hline(268,74,39,"E");
  c.hline(275,75,44,"Q");
  c.hline(321,54,45,"F");
  c.hline(342,55,38,"Q");
  c.hline(66,103,39,"F");
  c.hline(54,105,72,"Q");
  c.poly([0,235,28,224,49,198,68,207,95,171,109,188,139,198,157,218,178,209,
    215,194,234,159,246,180,268,185,292,220,317,205,339,165,354,180,384,186,
    384,320,0,320], "F");
  c.poly([0,244,40,224,72,239,119,213,148,228,194,219,218,240,254,206,
    272,211,295,228,322,214,346,229,384,208,384,320,0,320],"Q");
  for (let layer=0;layer<3;layer++) {
    const band = 223 + 31*layer;
    const tone = ["M","b","a"][layer];
    c.rect(0,band+38,width,320-band,tone);
    for (let x = -1; x < width + 10; x += 6+Math.round(random()*8)) {
      const y = band + Math.round(random()*18);
      const h = 20+Math.round(random()*32);
      const w = 5+Math.round(random()*8);
      for (let step=0;step<4;step++) {
        c.poly([x,y-h+step*6,x-w-step,y+step*3,x+w+step,y+step*3],tone);
      }
      c.rect(x-1,y,3,h,tone);
    }
  }
  for (const [x,y,w] of [[15,258,85],[189,259,61],[294,250,74],[43,290,118],[237,284,106]]) {
    c.hline(x,y,w,"c");
    c.hline(x+12,y+1,w-17,"b");
  }
});
sprite("prayer-sky", {base:"night",swap:{S:"a",M:"b",Q:"c",F:"d",E:"f",P:"Y"}});

sprite("forest-tree", {w:width,h:height}, c => {
  const random = c.rng(281);
  winding.slice(1).forEach((points, i) => {
    const thick = i >= 10 ? [10,8,6,4,2] : [20,16,14,13,10,6,3];
    chain(c, points, thick, "k");
    chain(c, points, thick.map(v => Math.max(1,v-4)), "u", 0, -1);
    chain(c, points, thick.map(v => Math.max(1,Math.round(v*.30))), "v", 0, -2);
    chain(c, points, [2,2,1,1,1], "w", 0, -4);
  });
  winding.slice(1, 10).forEach((points, index) => {
    const x = points[points.length-4];
    const y = points[points.length-3];
    c.line(x,y,x+(index%2 ? -27 : 23), y-21,"k",5);
    c.line(x,y-1,x+(index%2 ? -27 : 23),y-21,"v",2);
  });
  const trunk = winding[0];
  chain(c,trunk,[67,56,47,45,43,40,35,31,27,20,14],"k");
  chain(c,trunk,[57,52,42,40,38,36,31,27,22,16,12],"t",-2,0);
  chain(c,trunk,[42,40,34,33,30,28,24,20,16,11,8],"u",-6,0);
  chain(c,trunk,[22,23,19,16,16,14,12,11,9,7,6],"v",-12,0);
  chain(c,trunk,[4,4,3,4,4,3,2,2,2,1,1],"w",-17,0);
  chain(c,trunk,[4,4,4,3,3,3,3,2,2,1,1],"w",-4,0);
  chain(c,trunk,[3,3,3,2,3,2,2,2,2,1,1],"k",8,0);
  chain(c,trunk,[2,2,2,2,2,2,2,2,1,1],"v",12,0);
  for (const [x,y,vx,vy] of [[184,298,-4,-29],[204,253,7,-21],[214,220,-5,-18],
    [198,192,-8,-18],[176,147,-1,-23],[192,110,12,-19],[206,81,3,-19],[204,46,-7,-14]]) {
    c.line(x,y,x+vx,y+vy,"t",3);
    c.line(x-2,y-4,x+vx-2,y+vy+3,"w",1);
    c.line(x+4,y-1,x+vx+5,y+vy+8,"u",2);
  }
  for (const [x,y] of [[178,285],[212,230],[190,156],[214,89],[192,32]]) {
    c.ellipse(x,y,4,8,"t");
    c.ellipse(x-1,y-1,3,6,"v");
    c.vline(x,y-3,7,"k");
    c.vline(x-2,y-3,5,"w");
  }
  chain(c,[71,296,111,276,152,247,199,239,230,245,277,225,305,198], [2],"v");
  chain(c,[55,96,97,136,132,166,179,175,222,164,252,134,298,93],[1],"w");
  chain(c,[72,199,105,225,164,235,210,226,252,202,265,174],[1],"w");
  for (let i=0;i<landings.length;i++) {
    const [x,y]=landings[i];
    lantern(c,x+(i%2 ? 22 : -20),y+4,9+i%4*2,i%3===0?"W":"Y");
    platform(c,x,y,i);
  }
  for (let i=0;i<canopyGroups.length;i++) {
    const [x,y,rx,ry]=canopyGroups[i];
    bush(c,x,y,rx,ry,random,i%4===0);
  }
  for (const [x,y,n] of [[57,28,16],[152,26,9],[344,14,17],[336,85,10],
    [116,87,10],[25,99,11],[368,150,12],[141,198,9],[338,234,10],[34,227,10],[104,293,7]]) {
    lantern(c,x,y,n);
  }
  for (const [x,y] of [[102,74],[140,87],[267,72],[323,116],[90,153],[221,138],[23,161],
    [288,185],[124,213],[241,241],[347,225],[160,289],[50,251],[303,269],[362,294]]) {
    c.px(x,y,"A");
    c.px(x+1,y-1,"Y");
  }
});
sprite("forest-mid", {base:"forest-tree",swap:{G:"g",h:"G",j:"H",P:"p"}});
sprite("forest-low", {base:"forest-tree",swap:{v:"w",w:"x",G:"d",h:"e",H:"h",j:"H",J:"j"}});
sprite("prayer-tree", {base:"forest-tree",swap:{t:"r",u:"v",v:"w",G:"d",h:"e",H:"f",j:"J",J:"P",W:"Y"}});
sprite("prayer-mid", {base:"forest-tree",swap:{t:"r",u:"v",G:"G",h:"d",H:"e",j:"f",J:"J",P:"Y"}});
sprite("prayer-low", {base:"forest-tree",swap:{t:"r",u:"v",v:"w",G:"d",h:"H",H:"j",j:"J",J:"p",P:"B"}});

function flower(c,x,y,color) {
  c.vline(x,y,5,"H");
  c.px(x+1,y+2,"j");
  c.px(x-1,y+3,"H");
  c.hline(x-1,y,3,color);
  c.px(x,y-1,"Y");
}

sprite("forest-ground", {w:width,h:height}, c => {
  const random=c.rng(771);
  for (const [points, sizes] of [
    [[191,0,174,29,186,53,174,82,171,112,160,138,111,155,53,170,1,179],[74,69,63,52,42,25,12,3]],
    [[183,56,216,86,235,114,273,139,327,153,383,174],[47,35,29,26,13,4]],
    [[179,103,205,123,216,143,263,169,289,192],[31,24,17,10,3]],
    [[170,80,141,123,118,156,91,177,59,186],[33,29,17,13,3]]
  ]) {
    chain(c,points,sizes,"k");
    chain(c,points,sizes.map(n=>Math.max(1,n-7)),"u",-3,0);
    chain(c,points,sizes.map(n=>Math.max(1,Math.floor(n*.28))),"v",-8,-2);
    chain(c,points,[3,3,3,2,2,1,1],"w",-10,-4);
  }
  c.poly([0,162,30,158,63,165,96,175,126,173,153,182,178,167,212,176,247,180,
    273,163,305,160,337,166,362,155,384,159,384,320,0,320],"g");
  c.poly([0,173,36,167,72,177,98,182,130,177,158,190,181,173,219,185,247,188,
    274,173,308,170,337,180,366,164,384,171,384,302,0,302],"G");
  c.poly([0,204,52,187,85,198,129,200,161,196,205,192,249,199,297,182,
    343,194,384,182,384,283,0,290],"h");
  c.poly([154,320,178,285,215,259,230,241,221,225,187,216,163,202,168,191,
    182,184,198,193,180,201,204,210,241,221,258,240,245,260,216,286,205,320],"u");
  c.poly([165,320,187,283,223,256,236,240,229,227,191,214,172,202,172,192,187,189,
    193,194,181,201,204,210,241,224,251,241,242,257,212,284,196,320],"w");
  for (let i=0;i<600;i++) {
    const x=Math.floor(random()*width), y=162+Math.floor(random()*158);
    if (c.is(x,y,"Gh")) {
      const shade="GHHj"[i%4];
      c.hline(x,y,2+i%5,shade);
      c.px(x+1,y-1,shade);
      if (i%8===0) flower(c,x+1,y-3,"ABJP"[i%4]);
    }
    if (c.is(x,y,"w")) {
      c.hline(x,y,3+i%6,"x");
      if(i%6===0)c.hline(x+1,y+1,3,"v");
    }
  }
  for (const [x,y,rx,ry] of [[17,185,27,10],[365,179,24,11],[77,207,14,8],[314,195,15,7],
    [34,269,29,13],[340,275,31,15],[10,303,35,20],[365,313,40,20]]) {
    bush(c,x,y,rx,ry,random,true);
  }
  for(const [x,y] of [[155,205],[217,223],[257,260],[175,288],[110,233],[300,212]]) {
    c.rect(x-2,y,5,3,"u");
    c.vline(x,y-15,17,"w");
    lantern(c,x,y-17,3);
  }
  for (const [x,y] of [[37,230],[91,263],[291,249],[323,219],[113,200],[72,294]]) {
    c.poly([x-7,y+3,x-5,y-2,x-2,y-4,x+3,y-4,x+6,y,x+7,y+4],"b");
    c.hline(x-3,y-3,7,"f");
    c.hline(x-5,y-1,8,"d");
  }
});
sprite("prayer-ground", {base:"forest-ground",swap:{G:"d",h:"e",H:"f",j:"J",A:"B",P:"Y"}});

scene("forest-room", {w:192,h:136,bg:"k"}, c => {
  c.rect(0,0,192,104,"u");
  for(let x=0;x<192;x+=12) {
    c.vline(x,1,94,"t");
    c.vline(x+1,2,92,"v");
    c.vline(x+3,7+(x%9),21,"w");
    c.vline(x+8,48+(x%11),30,"t");
  }
  c.rect(0,101,192,35,"t");
  for(let y=102;y<136;y+=5) {
    c.hline(0,y,192,"v");
    for(let x=y%3*11;x<192;x+=27) c.vline(x,y,5,"k");
  }
  c.poly([0,0,17,0,2,21,0,24],"k");
  c.poly([162,0,192,0,192,28,183,15],"t");
  c.hline(0,9,192,"w");
  c.hline(0,11,192,"k");
  c.ellipse(100,44,32,30,"t");
  c.ellipse(100,44,28,26,"x");
  c.ellipse(100,44,25,23,"N");
  c.ellipse(100,44,22,20,"M");
  c.circ(107,39,7,"Y");
  c.circ(111,37,6,"M");
  for(const [x,y] of [[86,37],[91,32],[98,46],[114,50],[118,41],[83,50]]) c.px(x,y,"P");
  c.poly([78,54,92,48,103,54,117,47,122,56,118,61,106,64,88,61],"c");
  c.hline(75,43,51,"v");
  c.vline(100,20,48,"v");
  c.hline(68,71,64,"k");
  c.hline(69,70,62,"x");
  c.ellipse(105,120,52,11,"r");
  c.ellipse(104,119,47,9,"m");
  c.ellipse(104,119,42,6,"v");
  c.hline(86,119,36,"O");
  c.hline(92,116,24,"I");
  c.hline(92,122,24,"I");
  c.rect(12,56,36,49,"k");
  c.rect(15,57,30,47,"v");
  for(const y of [69,84,100]) {
    for(let x=17;x<43;x+=4) {
      const book=Math.floor((x-17)/4);
      c.rect(x,y-7-(x%3),3,7+(x%3),"hLmB"[(book+y)%4]);
    }
    c.hline(14,y,32,"x");
  }
  c.rect(134,84,46,20,"r");
  c.rect(138,87,38,14,"w");
  c.hline(136,88,44,"x");
  c.rect(135,71,45,14,"h");
  c.rect(140,73,16,9,"E");
  c.hline(133,85,49,"k");
  c.vline(139,19,36,"x");
  lantern(c,139,54,2);
  c.ellipse(58,102,13,5,"k");
  c.rect(56,85,9,19,"u");
  c.hline(49,88,22,"x");
  c.rect(55,78,10,8,"v");
  c.rect(57,78,6,6,"A");
  c.rect(59,78,2,4,"Y");
  c.rect(174,95,11,11,"v");
  c.hline(173,94,13,"I");
  bush(c,179,88,8,9,c.rng(77),true);
});
sprite("prayer-room", {base:"forest-room",swap:{m:"D",u:"v",w:"l",N:"a",M:"b",h:"G",E:"P"}});
