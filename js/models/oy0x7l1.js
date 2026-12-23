import * as T from 'three';
import { MM, rrShape, slab, cylZ } from './oy0x0.js';
import { PRODUCTS } from '../data/products.js';

const finishes = PRODUCTS['0x7l1'].swatches;
const depths = [.350, .240, .420, 1.680, .243, .400];

function wallpaper() {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 2080;
  const c = canvas.getContext('2d');
  c.fillStyle = '#071232';
  c.fillRect(0, 0, 960, 2080);
  // Overlapping folds of anodised foil.
  for (let i = 0; i < 10; i++) {
    c.save();
    c.translate(465 + 285 * Math.sin(i * 1.4), -320 + i * 297);
    c.rotate(-.97 + .18 * Math.sin(i));
    const g = c.createLinearGradient(0, -485, 0, 405);
    ['#f4fcff','#70dcff','#457eef','#1b40aa','#08143e','#040923'].forEach((color, j) =>
      g.addColorStop([0,.045,.18,.38,.72,1][j], color));
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(0,0,1620,485,0,0,Math.PI*2);
    c.fill();
    c.restore();
  }
  c.fillStyle = 'white';
  c.fillRect(347,2040,266,10);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function createOY0X7L1() {
  const root = new T.Group();
  const metal = (color, metalness = .68, roughness = .27) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const shell = metal(0xffffff, .52, .39);
  const satin = document.createElement('canvas');
  satin.width = satin.height = 512;
  const brush = satin.getContext('2d');
  const light = brush.createLinearGradient(0,0,320,512);
  ['#888e9a','#ffffff','#b0b6c1','#e9ecf4','#a8acb4'].forEach((value,i)=>light.addColorStop(i/4,value));
  brush.fillStyle = light;
  brush.fillRect(0,0,512,512);
  shell.map = new T.CanvasTexture(satin);
  shell.map.colorSpace = T.SRGBColorSpace;
  shell.map.repeat.set(1/73,1/156);
  shell.map.offset.set(.5,.5);
  const edge = metal(0xffffff, .88, .16);
  const etch = metal(0x626977);
  const black = metal(0x070b12,.25);
  const copper = metal(0xe69355);
  const materials = [black, metal(0x293848), edge, metal(0x343941), metal(0x171c23), shell];
  function add(parent, geometry, material, x=0, y=0, z=0) {
    const mesh = new T.Mesh(geometry,material);
    mesh.position.set(x*MM,y*MM,z*MM);
    parent.add(mesh);
    return mesh;
  }
  let top = 3.333 / 2;
  const layers = depths.map((depth,i) => {
    const group = new T.Group();
    root.add(group);
    const inset = [ .27,.22,0,.08,.08,.12 ][i];
    add(group, slab(73-inset,156-inset,10-inset/2,depth,.115),materials[i]);
    group.userData.center = top - depth/2;
    top -= depth;
    return group;
  });
  const [glass,display,chassis,cell,radio,back] = layers;
  const face = new T.ShapeGeometry(rrShape(70,153,8.5),24);
  const { position, uv } = face.attributes;
  for (let i=0; i<position.count; i++) {
    uv.setXY(i,position.getX(i)/70+.5,position.getY(i)/153+.5);
  }
  face.scale(MM,MM,MM);
  const map = wallpaper();
  add(glass,face,new T.MeshBasicMaterial({map,toneMapped:false}),0,0,.18);
  const ring = (parent,r,width,mat,x,y,z) =>
    add(parent,new T.RingGeometry((r-width)*MM,r*MM,96),mat,x,y,z);
  ring(display,2,1.95,edge,0,68,.13);
  add(chassis,slab(46,27,3,.1),black,0,51,.24);
  add(chassis,slab(15,15,1,.1),copper,7,51,.3);
  add(cell,slab(65,121,6,.06),metal(0x8293a4),0,-12,.85);
  for(let i=0;i<13;i++) ring(radio,24-i*.69,.47,copper,0,0,.13);
  // Flush engraving, oriented outwards on the rear.
  for(const x of [-7,7]) ring(back,2.95,.75,etch,x,0,-.205).rotation.y=Math.PI;
  for(const sign of [-1,1]) add(back,slab(.8,6.6,.39,.03),etch,0,0,-.205).rotation.z=sign*.59;
  const key = (side,y,h,mat) => {
    const mesh = add(cell,slab(1.37,h,.65,.36,.1),mat,side*36.54,y,.38);
    mesh.rotation.y=side*Math.PI/2;
    return mesh;
  };
  key(1,21,13,edge);
  key(1,44,21,edge);
  key(-1,52,9,black);
  const toggle = key(-1,54,4,metal(0xf32a34));
  toggle.position.x -= .13*MM;
  add(cell,slab(19,.35,.17,.1),black,0,77.97,.45).rotation.x=-Math.PI/2;
  add(cell,slab(4,.86,.4,.1),copper,23,77.97,.45).rotation.x=-Math.PI/2;

  const puck = new T.Group();
  root.add(puck);
  add(puck,cylZ(26,5,96),metal(0x9ca7bc));
  add(puck,cylZ(25.5,5.3,96),metal(0xf5f6fa,.1));
  ring(puck,21,.55,edge,0,0,-2.67).rotation.y=Math.PI;
  add(puck,cylZ(1.2,.2),new T.MeshBasicMaterial({color:0x45d896}),0,-16,-2.7);
  add(puck,slab(5,11,2,3,.6),shell,0,-30);
  add(puck,cylZ(1.4,48),shell,0,-58).rotation.x=Math.PI/2;

  function setBodyColor(name) {
    shell.color.set(finishes[name] ?? finishes.mercury);
    edge.color.copy(shell.color).lerp(new T.Color(0xffffff),.14);
    etch.color.copy(shell.color).multiplyScalar(.42);
    if (name==='graphene') etch.color.set(0x717887);
  }
  setBodyColor('mercury');
  return {
    state:{ explode:0, dock:0 },
    parts:{ layers },
    buildFallback:()=>new T.Group(),
    setup(container){ container.add(root); },
    snap(){},
    update({explode,dock}) {
      layers.forEach((layer,i)=>{
        layer.position.z=(layer.userData.center+(2.5-i)*17*explode)*MM;
      });
      puck.visible = dock > .01;
      puck.scale.setScalar(dock);
      puck.position.z = (-4.35-45*(1-dock))*MM;
    },
    api:{setBodyColor},
  };
}
