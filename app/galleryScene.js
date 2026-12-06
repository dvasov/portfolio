import * as T from "three";
import lettering from "./lettering.json";

// Coordinates are CSS pixels with the card center as origin. The camera
// matches the HTML perspective so the interactive controls stay registered.
const cameraDistance = 1600;
function outlines(commands) {
  const path = new T.ShapePath();
  for (const c of commands) {
    if (c.type === "M") path.moveTo(c.x,-c.y);
    if (c.type === "L") path.lineTo(c.x,-c.y);
    if (c.type === "Q") path.quadraticCurveTo(c.x1,-c.y1,c.x,-c.y);
    if (c.type === "C") path.bezierCurveTo(c.x1,-c.y1,c.x2,-c.y2,c.x,-c.y);
    if (c.type === "Z") path.currentPath.closePath();
  }
  return path.toShapes();
}

function rounded(w,h,r) {
  const s = new T.Shape(), x=w/2, y=h/2;
  s.moveTo(-x+r,-y);
  s.lineTo(x-r,-y);
  s.absarc(x-r,-y+r,r,-Math.PI/2,0,false);
  s.lineTo(x,y-r);
  s.absarc(x-r,y-r,r,0,Math.PI/2,false);
  s.lineTo(-x+r,y);
  s.absarc(-x+r,y-r,r,Math.PI/2,Math.PI,false);
  s.lineTo(-x,-y+r);
  s.absarc(-x+r,-y+r,r,Math.PI,Math.PI*1.5,false);
  return s;
}

function solid(shape,depth,bevel) {
  const geometry = new T.ExtrudeGeometry(shape,{
    depth, bevelEnabled:bevel>0, bevelThickness:bevel, bevelSize:bevel,
    bevelSegments:2, curveSegments:12, steps:1,
  });
  geometry.translate(0,0,-depth);
  return geometry;
}

export function createGalleryScene(card) {
  const plane = card.parentElement;
  const noir = !!card.closest(".noir");
  const arch = card.querySelector(".arch"), art = arch.querySelector(".art");
  const zoom = arch.querySelector(".zoom");
  const canvas = document.createElement("canvas");
  canvas.className = "gallery-webgl";
  canvas.setAttribute("aria-hidden","true");
  const context = canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:true});
  if (!context) return () => {};
  const renderer = new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.localClippingEnabled = true;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30,1,1,4000);
  camera.position.z = cameraDistance;
  const group = new T.Group();
  group.matrixAutoUpdate = false;
  scene.add(group,new T.HemisphereLight(0xfff4de,0x825134,1.6));
  const key = new T.DirectionalLight(0xffedcf,2.1);
  key.position.set(0,5,4);
  const left = new T.DirectionalLight(0xffdfac,1.15);
  const right = left.clone();
  left.position.set(-5,1,1);
  right.position.set(5,1,1);
  scene.add(key,left,right);
  const materials = [];
  function material(Type,options) {
    const m = new Type(options);
    materials.push(m);
    return m;
  }
  const bronze = material(T.MeshStandardMaterial,{
    color:noir?0xd4ab61:0xe2ab66,metalness:.21,roughness:.43,
  });
  // The depth-only face leaves the existing accessible HTML surface visible.
  // The solid rim projects beyond it as the card rotates.
  const mask = material(T.MeshBasicMaterial,{colorWrite:false});
  const edge = material(T.MeshStandardMaterial,{color:noir?0x57432b:0x854603,roughness:.6});
  const slab = new T.Mesh(new T.BufferGeometry(),[mask,edge]);
  slab.renderOrder = -2;
  group.add(slab);
  // A dark margin lets the entire photograph pan inside the arch without
  // stretching the edge pixels or zooming into the sculpture.
  const padded = document.createElement("canvas");
  padded.width=art.naturalWidth*2;
  padded.height=art.naturalHeight*2;
  const ctx=padded.getContext("2d");
  ctx.fillStyle="#09080e";
  ctx.fillRect(0,0,padded.width,padded.height);
  ctx.drawImage(art,padded.width/4,padded.height/4);
  const photo = new T.CanvasTexture(padded);
  photo.colorSpace = T.SRGBColorSpace;
  photo.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy());
  photo.needsUpdate = true;
  const portrait = new T.Mesh(new T.BufferGeometry(),[
    material(T.MeshBasicMaterial,{map:photo}),bronze,
  ]);
  group.add(portrait);
  const metrics = document.createElement("canvas").getContext("2d");
  const words = [...card.querySelectorAll("h1 span")].map(el=>{
    const clip = new T.Plane();
    const face = material(T.MeshBasicMaterial,{color:noir?0xf2ede4:0xffffff,clippingPlanes:[clip]});
    const side = material(T.MeshStandardMaterial,{
      color:noir?0xc39a50:0xd2a66e,roughness:.44,metalness:.22,clippingPlanes:[clip],
    });
    const shape = outlines(lettering[noir?"noir":"amber"][el.textContent]);
    const mesh = new T.Mesh(solid(shape,100,noir?1.5:5),[face,side]);
    group.add(mesh);
    return {el,mesh,clip};
  });
  let width,height,aw,ah,unit,ax,ay,frame=0,visible=true,disposed=false,resize=true;
  const flip = new T.Matrix4().makeScale(1,-1,1);
  const normal = new T.Vector3(0,1,0);
  const point = new T.Vector3();
  const eye = new T.Vector3(), inverse = new T.Matrix4();
  function layout() {
    width=card.clientWidth; height=card.clientHeight; unit=width/870;
    const w=plane.clientWidth,h=plane.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,2400/Math.max(w,h)));
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*cameraDistance)));
    camera.updateProjectionMatrix();
    slab.geometry.dispose();
    slab.geometry=solid(rounded(width,height,parseFloat(getComputedStyle(card).borderRadius)),16*unit,0);
    aw=arch.offsetWidth; ah=arch.offsetHeight;
    ax=arch.offsetLeft+aw/2-width/2;
    ay=height/2-arch.offsetTop-ah/2;
    portrait.geometry.dispose();
    portrait.geometry=solid(rounded(aw,ah,Math.min(aw,ah)/2),24*unit,1.1*unit);
    const {position,uv}=portrait.geometry.attributes;
    for(let i=0;i<position.count;i++) uv.setXY(i,position.getX(i)/aw+.5,position.getY(i)/ah+.5);
    for(const word of words) {
      const {el}=word, style=getComputedStyle(el);
      const size=parseFloat(style.fontSize);
      metrics.font=style.fontWeight+" "+size+"px "+style.fontFamily;
      const m=metrics.measureText(el.textContent);
      const baseline=(el.offsetHeight+m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2;
      word.size=size/1000;
      word.left=el.offsetLeft-width/2;
      word.top=height/2-el.offsetTop;
      word.baseline=baseline;
      word.height=el.offsetHeight;
      word.center=new T.Vector3(el.offsetWidth/2,baseline-word.height/2,0);
    }
    resize=false;
  }
  function render() {
    frame=0;
    if(disposed || !visible || context.isContextLost()) return;
    if(resize) layout();
    const style=getComputedStyle(card);
    const lift=Number(style.getPropertyValue("--lift"));
    const dx=Number(style.getPropertyValue("--drift"));
    const dy=Number(style.getPropertyValue("--rise"));
    const matrix=new DOMMatrixReadOnly(style.transform);
    group.matrix.fromArray(matrix.toFloat32Array()).premultiply(flip).multiply(flip);
    group.matrixWorldNeedsUpdate=true;
    const compact=height>width;
    const depth=Math.min(width/870,1.15)*(compact ? .58 : 1);
    for(const word of words) {
      const {el,mesh,clip}=word;
      const reveal=Number(getComputedStyle(el).getPropertyValue("--reveal"));
      const shift=(1-reveal)*word.height*.28;
      const bottom=1-reveal*1.75;
      mesh.visible=reveal>0;
      mesh.scale.set(word.size,word.size,unit*(.05+.25*lift));
      // Rotate about the word's center, keeping the typographic baseline
      // aligned with the HTML shadow as the side faces come into view.
      mesh.rotation.set(dy*.055,dx*.085,0);
      mesh.position.set(word.left+dx*7*unit,word.top-word.baseline-shift-dy*7*unit,9*unit+lift*96*depth);
      mesh.position.add(word.center).sub(point.copy(word.center).applyEuler(mesh.rotation));
      clip.setFromNormalAndCoplanarPoint(normal,point.set(0,word.top-shift-word.height*(1-bottom),0)).applyMatrix4(group.matrix);
    }
    const scale=new DOMMatrixReadOnly(getComputedStyle(arch).transform).a;
    portrait.visible=scale>.001;
    portrait.scale.set(scale,scale,scale*(.28+1.32*lift));
    portrait.position.set(ax+dx*5*unit,ay-dy*7*unit,10*unit+lift*140*depth);
    // Measure yaw from the actual sight line, especially on the off-center
    // Noir portrait. Equal left and right travel exposes equal side depth.
    eye.copy(camera.position).applyMatrix4(inverse.copy(group.matrix).invert()).sub(portrait.position);
    portrait.rotation.set(dy*.085,Math.atan2(eye.x,eye.z)+dx*.235,0,"YXZ");
    portrait.material[0].color.setStyle(getComputedStyle(arch).getPropertyValue("--light").trim());
    const reveal=new DOMMatrixReadOnly(getComputedStyle(zoom).transform).a;
    const fit=Math.min(aw/art.naturalWidth,ah/art.naturalHeight);
    const su=aw/(padded.width*fit*reveal),sv=ah/(padded.height*fit*reveal);
    photo.repeat.set(su,sv);
    photo.offset.set(.5-su/2+dx*su*.046,.5-sv/2-dy*sv*.035);
    renderer.render(scene,camera);
    card.classList.add("webgl-active");
    if(arch.getAnimations().some(a=>a.playState==="running")) request();
  }
  function request() {
    if(!frame && visible && !disposed) frame=requestAnimationFrame(render);
  }
  // GSAP writes the reveal during animation frames. Paint its geometry in
  // that same frame so the HTML shadows cannot get a frame ahead of the type.
  const mutation=new MutationObserver(records=>{
    if (records.some(record=>words.some(word=>word.el===record.target))) {
      cancelAnimationFrame(frame);
      render();
    } else request();
  });
  mutation.observe(card,{subtree:true,attributes:true,attributeFilter:["style"]});
  const observer=new ResizeObserver(()=>{resize=true;request();});
  const refresh=()=>{resize=true;request();};
  document.fonts.addEventListener("loadingdone",refresh);
  observer.observe(plane);
  observer.observe(card);
  const visibility=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request();});
  visibility.observe(plane);
  const lost=event=>{event.preventDefault();card.classList.remove("webgl-active");};
  canvas.addEventListener("webglcontextlost",lost);
  canvas.addEventListener("webglcontextrestored",request);
  arch.addEventListener("transitionrun",request);
  arch.addEventListener("transitionend",request);
  plane.append(canvas);
  layout();
  renderer.compile(scene,camera);
  render();
  return ()=>{
    disposed=true;
    cancelAnimationFrame(frame);
    mutation.disconnect();observer.disconnect();visibility.disconnect();
    document.fonts.removeEventListener("loadingdone",refresh);
    canvas.removeEventListener("webglcontextlost",lost);
    canvas.removeEventListener("webglcontextrestored",request);
    arch.removeEventListener("transitionrun",request);
    arch.removeEventListener("transitionend",request);
    card.classList.remove("webgl-active");
    group.children.forEach(mesh=>mesh.geometry.dispose());
    materials.forEach(m=>m.dispose());
    photo.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();
  };
}
