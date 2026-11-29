import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
// Bridge for the existing game's interleaved position/color triangle buffers.
export function createRenderer(canvas){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.15;
 const scene=new THREE.Scene();
 scene.fog=new THREE.FogExp2(0xc9e4dc,.012);
 const camera=new THREE.PerspectiveCamera(62,1,.1,180);
 const ambient=new THREE.HemisphereLight(0xfff4de,0x75876d,2.1);scene.add(ambient);
 const sun=new THREE.DirectionalLight(0xffe6c1,2.4);sun.position.set(-16,28,12);scene.add(sun);
 const fill=new THREE.DirectionalLight(0xc3deff,.75);fill.position.set(12,9,-8);scene.add(fill);
 const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.02,side:THREE.DoubleSide});
 const meshes=new Map();
 function geometry(data){const g=new THREE.BufferGeometry(),n=data.length/6,p=new Float32Array(n*3),c=new Float32Array(n*3);for(let i=0;i<n;i++){p.set(data.subarray(i*6,i*6+3),i*3);for(let j=0;j<3;j++)c[i*3+j]=THREE.MathUtils.SRGBToLinear?THREE.MathUtils.SRGBToLinear(data[i*6+3+j]):Math.pow(Math.max(0,data[i*6+3+j]),2.2)}g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));g.computeVertexNormals();return g}
 function setMesh(id,data,dynamic=false){const prev=meshes.get(id);if(prev){prev.geometry.dispose();prev.geometry=geometry(data);return prev}const m=new THREE.Mesh(geometry(data),mat);m.frustumCulled=!dynamic;meshes.set(id,m);scene.add(m);return m}
 const loader=new GLTFLoader();
 async function loadAsset(url,{x=0,y=0,z=0,scale=1}={}){const gltf=await loader.loadAsync(url);const root=gltf.scene;root.position.set(x,y,z);root.scale.setScalar(scale);scene.add(root);const mixer=new THREE.AnimationMixer(root);if(gltf.animations.length)mixer.clipAction(gltf.animations[0]).play();return {root,mixer,animations:gltf.animations}}
 function render({eye,target,inside=false,width,height}){const w=Math.max(1,width),h=Math.max(1,height);if(renderer.domElement.clientWidth!==w||renderer.domElement.clientHeight!==h||camera.aspect!==w/h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}camera.position.set(...eye);camera.lookAt(...target);for(const [id,m] of meshes)if(id!=='actors')m.visible=id===(inside?'hall':'world');renderer.render(scene,camera)}
 return {setMesh,loadAsset,render,scene,camera,renderer};
}
