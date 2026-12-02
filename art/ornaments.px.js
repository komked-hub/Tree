pal({
  k:"#202321", d:"#4b3028", t:"#764538", r:"#a45538", o:"#bf7246", O:"#dda06a", P:"#f3bf87",
  b:"#3b2825", T:"#603d34", B:"#8a5941", q:"#cb9375",
  g:"#263b2d", m:"#36583d", G:"#47754d", j:"#66964d", v:"#8ab75a", J:"#b7d97a", V:"#e3e991",
  u:"#37432c", U:"#52613a", i:"#70824b", I:"#96a75a", e:"#b6b773", z:"#536444",
  s:"#2c4550", S:"#435a65", c:"#57747a", h:"#739490", H:"#a4ad87",
  y:"#fbd36c", Y:"#ffe989", a:"#dc7841", A:"#eea857", W:"#fff9b4",
});

const sprout = {w:64,h:80};
const sapling = {w:94,h:117};
const picture = {w:148,h:202};

function clayPot(c,x,y,w,h,rim,body,light,shine) {
  const mid=x+Math.floor(w/2);
  const ry=Math.max(5,Math.floor(w*.13));
  c.poly([x+3,y+3,x+w-4,y+3,x+w-7,y+h-5,x+w-12,y+h,x+11,y+h,x+6,y+h-5],"k");
  c.poly([x+5,y+3,x+w-6,y+4,x+w-9,y+h-6,x+w-13,y+h-2,x+12,y+h-2,x+8,y+h-7],body);
  c.poly([x+6,y+5,x+16,y+7,x+17,y+h-5,x+13,y+h-3,x+9,y+h-8],light);
  c.poly([x+w-16,y+7,x+w-5,y+3,x+w-9,y+h-6,x+w-15,y+h-2,x+w-18,y+h-2],rim);
  c.hline(x+14,y+h-2,w-28,"t");
  c.hline(x+12,y+h-1,w-24,"d");
  c.ellipse(mid,y,Math.floor(w/2),ry+1,"k");
  c.ellipse(mid,y,Math.floor(w/2)-2,ry,rim);
  c.ellipse(mid,y-1,Math.floor(w/2)-5,ry-2,"b");
  c.ellipse(mid-1,y,Math.floor(w/2)-9,ry-4,"T");
  c.hline(x+12,y-ry+2,w-23,shine);
  c.hline(x+10,y+ry-1,w-20,light);
  c.hline(x+15,y+ry+1,w-30,rim);
  c.rect(x+8,y+1,3,4,shine);
  c.hline(x+17,y-1,7,"B");
  c.hline(mid+6,y+1,10,"B");
  c.px(mid-4,y+2,"q");
}

sprite("sprout-pot",sprout,c=> {
  clayPot(c,10,56,44,21,"r","o","O","P");
  c.hline(18,62,27,"o");
  c.hline(21,76,22,"r");
});

sprite("sprout-stem",sprout,c=> {
  c.line(32,58,30,49,"u",4);
  c.line(30,49,31,43,"g",4);
  c.line(31,43,34,35,"g",3);
  c.line(32,56,30,49,"B",1);
  c.line(30,50,32,40,"i",1);
  c.line(32,40,34,34,"I",1);
  c.line(33,41,29,33,"z",2);
  c.line(33,40,38,34,"z",2);
  c.poly([33,35,32,29,35,26,36,30],"G");
  c.line(34,32,35,28,"I");
});

sprite("sprout-leaf-left",sprout,c=> {
  c.poly([31,36,26,34,21,34,22,31,17,30,18,28,13,26,15,24,10,21,12,19,
    8,16,9,14,6,10,4,5,11,7,13,7,14,10,18,10,18,13,23,14,22,16,
    27,18,26,20,30,23,29,25,32,28,33,33],"g");
  c.poly([29,33,24,31,19,28,15,24,13,20,11,16,8,9,16,12,21,15,25,20,
    29,24,30,28,31,32],"i");
  c.poly([10,10,16,14,20,17,25,22,29,29,24,27,20,23,16,19],"I");
  c.line(8,9,29,32,"u");
  c.line(15,17,13,21,"U");
  c.line(19,21,18,26,"U");
  c.line(21,23,25,22,"e");
  c.line(24,27,23,30,"U");
  c.line(26,29,30,29,"I");
});

sprite("sprout-leaf-right",sprout,c=> {
  c.poly([34,40,35,34,36,28,39,24,42,24,43,21,47,21,47,18,52,18,53,15,
    57,15,62,11,61,18,60,21,58,21,58,25,55,25,55,29,52,28,50,33,
    47,32,45,36,41,35,38,39],"g");
  c.poly([37,37,39,30,43,25,49,22,57,18,59,17,57,23,53,27,48,31,44,34,40,36],"I");
  c.poly([37,37,42,31,49,26,57,20,56,24,51,29,46,32,43,35],"U");
  c.line(38,36,56,20,"u");
  c.line(42,32,43,27,"i");
  c.line(45,29,46,25,"e");
  c.line(46,29,50,29,"I");
  c.line(50,25,53,25,"e");
  c.px(57,19,"e");
});

sprite("sapling-pot",sapling,c=> {
  clayPot(c,20,91,55,24,"t","r","o","P");
  c.hline(30,99,34,"O");
  c.hline(34,111,29,"o");
  for (const x of [34,39,44,50,55,60]) {
    c.px(x,105,"P");
    c.px(x+1,106,"O");
    c.px(x,107,"d");
  }
  c.hline(35,91,7,"j");
  c.hline(55,92,8,"G");
});

sprite("sapling-trunk",sapling,c=> {
  const branches = [
    [[47,94,9],[44,77,8],[49,60,7],[47,49,5],[48,35,3],[49,24,2]],
    [[44,77,6],[54,64,5],[63,57,4],[70,46,3],[75,39,2]],
    [[47,65,6],[39,60,5],[34,52,4],[27,47,3],[22,40,2]],
    [[48,51,4],[42,43,3],[37,40,2],[33,32,2]],
    [[49,60,5],[56,51,4],[58,45,3],[64,36,2]],
    [[34,52,3],[23,50,2],[14,44,2]],
    [[64,56,3],[76,53,2],[83,46,2]],
  ];
  for (const points of branches) {
    for (let index = 1; index < points.length; index++) {
      const [x, y, width] = points[index - 1];
      const [nextX, nextY] = points[index];
      c.line(x,y,nextX,nextY,"b",width);
      c.line(x-1,y,nextX-1,nextY,"B",Math.max(1,width-3));
      c.line(x-1,y,nextX-1,nextY,width>3?"q":"z");
    }
  }
  c.line(44,79,47,67,"T",2);
  c.line(45,91,41,94,"T",2);
  c.line(49,88,54,93,"T",2);
  c.hline(41,92,5,"B");
  c.px(49,87,"q");
});

function crown(c,x,y,clusters,seed) {
  const random = c.rng(seed);
  for (const [dx,dy,rx,ry] of clusters) {
    const atX = x + dx;
    const atY = y + dy;
    const points = [
      [-1,.32],[-.83,.02],[-.61,-.18],[-.57,-.52],[-.37,-.57],[-.29,-.86],
      [-.12,-.78],[.05,-1],[.21,-.74],[.44,-.84],[.68,-.51],[.77,-.47],[.76,-.2],
      [1,.05],[.88,.22],[.97,.47],[.7,.49],[.54,.67],[.3,.58],[.05,.88],
      [-.08,.73],[-.38,.88],[-.5,.59],[-.77,.6],[-.72,.38],
    ].flatMap(([px,py]) => [Math.round(atX + px * rx),Math.round(atY + py * ry)]);
    c.poly(points,"u");
    c.clip(points,() => {
      c.ellipse(atX-1,atY-2,rx-1,ry-1,"U");
      c.ellipse(atX-2,atY-3,Math.max(1,rx-4),Math.max(1,ry-3),"i");
      for (let index = 0; index < rx * 3; index++) {
        const dx = (random()*2 - 1) * rx;
        const dy = (random()*2 - 1) * ry;
        const px = Math.round(atX + dx);
        const py = Math.round(atY + dy);
        const colors = dy < -1 ? "iIIe" : "uUii";
        c.hline(px,py,1+(index%3),colors[index%4]);
        if (index%7===0) c.px(px-1,py+1,dy<0?"I":"U");
      }
    });
    if (random()>.42) {
      c.px(atX-2,atY+ry,"U");
      c.px(atX+3,atY+ry-1,"i");
    }
  }
}

sprite("sapling-crown-left",sapling,c=> {
  crown(c,24,35,[[8,4,10,6],[-11,5,12,7],[-7,-2,12,9],[4,-8,13,9],[12,0,11,7],[-1,7,9,5]],323);
});
sprite("sapling-crown-right",sapling,c=> {
  crown(c,70,32,[[10,8,12,7],[6,0,14,9],[-8,5,12,7],[-4,-5,14,9],[10,2,12,7]],727);
});
sprite("sapling-crown-top",sapling,c=> {
  crown(c,48,23,[[-13,1,13,9],[12,1,13,10],[-6,-5,13,10],[3,-7,12,10],[-4,5,11,6],[7,3,10,6]],911);
});

function rock(c,x,y,w,h) {
  c.poly([x,y,x+3,y-h+7,x+8,y-h+2,x+w-12,y-h,x+w-3,y-h+7,x+w,y-2,x+w-4,y+2,x+4,y+1],"g");
  c.poly([x+1,y-2,x+5,y-h+8,x+9,y-h+4,x+w-12,y-h+2,x+w-5,y-h+7,x+w-2,y-3],"S");
  c.poly([x+7,y-h+5,x+w-12,y-h+2,x+w-6,y-h+6,x+w-13,y-h+9,x+5,y-h+10],"h");
  c.poly([x+4,y-3,x+7,y-h+9,x+w-13,y-h+9,x+w-10,y-h+13,x+w-3,y-3],"c");
  c.line(x+13,y-h+8,x+17,y-2,"s",2);
  c.line(x+w-10,y-h+10,x+w-12,y-3,"S");
  c.hline(x+8,y-h+4,7,"j");
  c.hline(x+13,y-h+6,8,"G");
  c.px(x+w-16,y-h+3,"J");
}

sprite("forest-rocks",picture,c=> {
  rock(c,3,185,38,31);
  rock(c,12,195,36,29);
  rock(c,31,194,18,12);
  rock(c,105,159,36,37);
  rock(c,121,162,23,22);
  rock(c,105,180,19,9);
});

function blooms(c,arr) {
  for (const [x,y,height,drift,r] of arr) {
    const topX=x+drift;
    const topY=y-height;
    c.line(x,y,topX,topY,"m",2);
    c.line(x-1,y-2,topX,topY+2,"j",1);
    c.line(x-1,y-6,x-4,y-12,"G",2);
    c.line(x,y-9,x+4,y-13,"j",2);
    c.poly([topX-r,topY-1,topX-r+1,topY-3,topX-1,topY-2,topX,topY-r-1,
      topX+2,topY-r,topX+2,topY-1,topX+r,topY-2,topX+r+1,topY,topX+2,topY+2,
      topX+1,topY+4,topX-2,topY+2],"a");
    c.hline(topX-r+1,topY,2*r-1,"y");
    c.vline(topX,topY-r+1,r+2,"Y");
    c.px(topX-1,topY-1,"W");
    c.px(topX+2,topY+1,"A");
  }
}

sprite("forest-flowers-left",picture,c=> {
  blooms(c,[[22,201,18,-7,3],[31,200,26,-5,4],[38,200,16,4,4],[25,201,10,-8,2],
    [16,200,9,-4,2],[45,200,32,4,3],[27,201,21,-1,3],[54,201,13,3,2]]);
});
sprite("forest-flowers-right",picture,c=> {
  blooms(c,[[108,201,16,-3,3],[117,201,23,-4,4],[130,201,20,4,3],[138,201,29,2,4],
    [145,201,15,0,2],[114,201,8,-1,2],[126,201,11,5,2],[124,175,11,2,2],
    [136,165,13,-3,3],[146,176,16,-3,2]]);
});
sprite("forest-rays",picture,c=> {
  c.poly([37,0,43,0,121,180,82,180],"#ffe27d25");
  c.poly([52,0,57,0,138,167,108,168],"#fff29928");
  c.poly([66,0,70,0,148,108,145,131],"#ffe89320");
  c.poly([34,5,37,4,99,159,86,159],"#ffef9829");
  c.poly([49,0,54,0,86,106,59,104],"#ffe0881c");
  c.poly([56,0,59,0,116,125,98,125],"#ffffb425");
});
