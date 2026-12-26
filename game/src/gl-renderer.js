// Minimal WebGL renderer: vertex-coloured low-poly meshes, sun light, fog and a gradient sky.
import { hexColor, mixColor } from './math3d.js';

const VERT = `
attribute vec3 aPos; attribute vec3 aNorm; attribute vec3 aColor; attribute float aAlpha;
uniform mat4 uMVP; uniform mat4 uModel;
varying vec3 vColor; varying vec3 vNorm; varying vec3 vWorld; varying float vAlpha;
void main(){
  vec4 w = uModel * vec4(aPos,1.0);
  vWorld = w.xyz; vColor = aColor; vAlpha = aAlpha;
  vNorm = normalize(mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNorm);
  gl_Position = uMVP * vec4(aPos,1.0);
}`;
const FRAG = `
precision mediump float;
varying vec3 vColor; varying vec3 vNorm; varying vec3 vWorld; varying float vAlpha;
uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uAmbient;
uniform vec3 uFogColor; uniform vec3 uCamPos; uniform float uFogDensity; uniform float uEmissive;
void main(){
  vec3 n = normalize(vNorm);
  if (!gl_FrontFacing) n = -n;
  float diff = max(dot(n, normalize(uSunDir)), 0.0);
  float wrap = diff * 0.75 + 0.25 * max(dot(n, normalize(uSunDir)) * 0.5 + 0.5, 0.0);
  vec3 col = vColor * (uAmbient + uSunColor * wrap) + vColor * uEmissive;
  float dist = length(uCamPos - vWorld);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor, clamp(fog, 0.0, 0.92));
  gl_FragColor = vec4(col, vAlpha);
}`;
const SKY_VERT = `attribute vec2 aPos; varying vec2 vUv; void main(){ vUv=aPos*0.5+0.5; gl_Position=vec4(aPos,0.9999,1.0); }`;
const SKY_FRAG = `
precision mediump float; varying vec2 vUv;
uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSunGlow; uniform vec2 uSunScreen;
void main(){
  vec3 col = mix(uHorizon, uTop, pow(clamp(vUv.y,0.0,1.0), 0.72));
  float d = distance(vUv * vec2(1.6,1.0), uSunScreen * vec2(1.6,1.0));
  col += uSunGlow * (pow(max(1.0-d,0.0), 6.0)*0.55 + smoothstep(0.055,0.045,d)*0.9);
  gl_FragColor = vec4(col,1.0);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}

// Accumulates transformed primitives into one vertex-coloured mesh.
export class MeshBuilder {
  constructor() { this.data = []; }
  get vertexCount() { return this.data.length / 10; }
  tri(a, b, c, color, alpha = 1) {
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
    const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
    let nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx/=l; ny/=l; nz/=l;
    const col = typeof color === 'string' ? hexColor(color) : color;
    for (const p of [a, b, c]) this.data.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2], alpha);
  }
  quad(a, b, c, d, color, alpha = 1) { this.tri(a, b, c, color, alpha); this.tri(a, c, d, color, alpha); }
  // Axis-aligned box, optionally rotated around Y. (x,y,z) is the centre of the base.
  box(x, y, z, w, h, d, color, rotY = 0, alpha = 1) {
    const c = Math.cos(rotY), s = Math.sin(rotY), hw = w/2, hd = d/2;
    const P = (px, py, pz) => [x + px*c + pz*s, y + py, z - px*s + pz*c];
    const a=P(-hw,0,-hd), b=P(hw,0,-hd), e=P(hw,0,hd), f=P(-hw,0,hd);
    const a2=P(-hw,h,-hd), b2=P(hw,h,-hd), e2=P(hw,h,hd), f2=P(-hw,h,hd);
    const shade = (f2c) => typeof color === 'string' ? mixColor(hexColor(color), [0,0,0], f2c) : color;
    this.quad(a2, b2, e2, f2, color, alpha);                 // top
    this.quad(b, a, a2, b2, shade(0.16), alpha);             // north
    this.quad(e, b, b2, e2, shade(0.05), alpha);             // east
    this.quad(f, e, e2, f2, shade(0.10), alpha);             // south
    this.quad(a, f, f2, a2, shade(0.22), alpha);             // west
  }
  // Pyramid / hip roof sitting on a box footprint.
  roof(x, y, z, w, h, d, color, rotY = 0) {
    const c = Math.cos(rotY), s = Math.sin(rotY), hw = w/2, hd = d/2;
    const P = (px, py, pz) => [x + px*c + pz*s, y + py, z - px*s + pz*c];
    const a=P(-hw,0,-hd), b=P(hw,0,-hd), e=P(hw,0,hd), f=P(-hw,0,hd), t=P(0,h,0);
    this.tri(a, b, t, color); this.tri(b, e, t, color); this.tri(e, f, t, color); this.tri(f, a, t, color);
  }
  // Gabled roof: ridge along local X.
  gableRoof(x, y, z, w, h, d, color, rotY = 0) {
    const c = Math.cos(rotY), s = Math.sin(rotY), hw = w/2, hd = d/2;
    const P = (px, py, pz) => [x + px*c + pz*s, y + py, z - px*s + pz*c];
    const a=P(-hw,0,-hd), b=P(hw,0,-hd), e=P(hw,0,hd), f=P(-hw,0,hd);
    const r1=P(-hw,h,0), r2=P(hw,h,0);
    this.quad(a, b, r2, r1, color); this.quad(e, f, r1, r2, color);
    this.tri(b, e, r2, color); this.tri(f, a, r1, color);
  }
  cone(x, y, z, r, h, color, seg = 7, alpha = 1) {
    for (let i = 0; i < seg; i++) {
      const a1 = i/seg*Math.PI*2, a2 = (i+1)/seg*Math.PI*2;
      this.tri([x+Math.cos(a1)*r, y, z+Math.sin(a1)*r],
               [x+Math.cos(a2)*r, y, z+Math.sin(a2)*r],
               [x, y+h, z], color, alpha);
    }
  }
  cylinder(x, y, z, rTop, rBot, h, color, seg = 10, alpha = 1, capTop = true) {
    for (let i = 0; i < seg; i++) {
      const a1 = i/seg*Math.PI*2, a2 = (i+1)/seg*Math.PI*2;
      const p1=[x+Math.cos(a1)*rBot,y,z+Math.sin(a1)*rBot], p2=[x+Math.cos(a2)*rBot,y,z+Math.sin(a2)*rBot];
      const p3=[x+Math.cos(a2)*rTop,y+h,z+Math.sin(a2)*rTop], p4=[x+Math.cos(a1)*rTop,y+h,z+Math.sin(a1)*rTop];
      this.quad(p1, p2, p3, p4, color, alpha);
      if (capTop) this.tri([x,y+h,z], p4, p3, color, alpha);
    }
  }
  sphere(x, y, z, r, color, seg = 8, squash = 1, alpha = 1) {
    const rings = 5;
    for (let j = 0; j < rings; j++) {
      const t1 = j/rings*Math.PI, t2 = (j+1)/rings*Math.PI;
      for (let i = 0; i < seg; i++) {
        const a1 = i/seg*Math.PI*2, a2 = (i+1)/seg*Math.PI*2;
        const P = (t, a) => [x + r*Math.sin(t)*Math.cos(a), y + r*Math.cos(t)*squash, z + r*Math.sin(t)*Math.sin(a)];
        this.quad(P(t1,a1), P(t1,a2), P(t2,a2), P(t2,a1), color, alpha);
      }
    }
  }
  // Flat disc slightly above ground: fake soft shadow / plaza paving.
  disc(x, y, z, r, color, alpha = 0.32, seg = 14) {
    for (let i = 0; i < seg; i++) {
      const a1 = i/seg*Math.PI*2, a2 = (i+1)/seg*Math.PI*2;
      this.tri([x,y,z], [x+Math.cos(a2)*r,y,z+Math.sin(a2)*r], [x+Math.cos(a1)*r,y,z+Math.sin(a1)*r], color, alpha);
    }
  }
  build(gl) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.data), gl.STATIC_DRAW);
    return { buf, count: this.vertexCount };
  }
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true, alpha: false });
    if (!gl) throw new Error('WebGL is not available in this browser.');
    this.gl = gl;
    this.prog = program(gl, VERT, FRAG);
    this.skyProg = program(gl, SKY_VERT, SKY_FRAG);
    this.loc = {};
    for (const n of ['aPos','aNorm','aColor','aAlpha']) this.loc[n] = gl.getAttribLocation(this.prog, n);
    this.uni = {};
    for (const n of ['uMVP','uModel','uSunDir','uSunColor','uAmbient','uFogColor','uCamPos','uFogDensity','uEmissive'])
      this.uni[n] = gl.getUniformLocation(this.prog, n);
    this.skyUni = {};
    for (const n of ['uTop','uHorizon','uSunGlow','uSunScreen']) this.skyUni[n] = gl.getUniformLocation(this.skyProg, n);
    this.skyLoc = gl.getAttribLocation(this.skyProg, 'aPos');
    this.skyBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);
    this.resize();
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(this.canvas.clientWidth * dpr), h = Math.floor(this.canvas.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.aspect = this.canvas.width / Math.max(1, this.canvas.height);
  }
  drawSky(top, horizon, sunGlow, sunScreen) {
    const gl = this.gl;
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.useProgram(this.skyProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.enableVertexAttribArray(this.skyLoc);
    gl.vertexAttribPointer(this.skyLoc, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(this.skyUni.uTop, top);
    gl.uniform3fv(this.skyUni.uHorizon, horizon);
    gl.uniform3fv(this.skyUni.uSunGlow, sunGlow);
    gl.uniform2fv(this.skyUni.uSunScreen, sunScreen);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(this.skyLoc);
    gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
  }
  beginFrame(env, camPos) {
    const gl = this.gl;
    gl.clearColor(env.fog[0], env.fog[1], env.fog[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.drawSky(env.skyTop, env.skyHorizon, env.sunGlow, env.sunScreen);
    gl.useProgram(this.prog);
    gl.uniform3fv(this.uni.uSunDir, env.sunDir);
    gl.uniform3fv(this.uni.uSunColor, env.sunColor);
    gl.uniform3fv(this.uni.uAmbient, env.ambient);
    gl.uniform3fv(this.uni.uFogColor, env.fog);
    gl.uniform3fv(this.uni.uCamPos, camPos);
    gl.uniform1f(this.uni.uFogDensity, env.fogDensity);
  }
  draw(mesh, viewProj, model = null, opts = {}) {
    if (!mesh || mesh.count === 0) return;
    const gl = this.gl;
    const m = model || [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
    // MVP = viewProj * model
    const mvp = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) mvp[c*4+r] += viewProj[k*4+r] * m[c*4+k];
    gl.uniformMatrix4fv(this.uni.uMVP, false, mvp);
    gl.uniformMatrix4fv(this.uni.uModel, false, m);
    gl.uniform1f(this.uni.uEmissive, opts.emissive || 0);
    if (opts.transparent) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, opts.additive ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
    }
    if (opts.doubleSide) gl.disable(gl.CULL_FACE);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
    const stride = 40;
    gl.enableVertexAttribArray(this.loc.aPos);   gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.loc.aNorm);  gl.vertexAttribPointer(this.loc.aNorm, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(this.loc.aColor); gl.vertexAttribPointer(this.loc.aColor, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(this.loc.aAlpha); gl.vertexAttribPointer(this.loc.aAlpha, 1, gl.FLOAT, false, stride, 36);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    for (const n of ['aPos','aNorm','aColor','aAlpha']) gl.disableVertexAttribArray(this.loc[n]);
    if (opts.transparent) { gl.disable(gl.BLEND); gl.depthMask(true); }
  }
  dynamicMesh(builder) { return builder.build(this.gl); }
}
export function modelMatrix(x, y, z, rotY = 0, scale = 1, rotX = 0, rotZ = 0) {
  const cy = Math.cos(rotY), sy = Math.sin(rotY);
  const cx = Math.cos(rotX), sx = Math.sin(rotX);
  const cz = Math.cos(rotZ), sz = Math.sin(rotZ);
  // R = Ry * Rx * Rz, column-major
  const r00 = cy*cz + sy*sx*sz, r01 = cx*sz,        r02 = -sy*cz + cy*sx*sz;
  const r10 = -cy*sz + sy*sx*cz, r11 = cx*cz,       r12 = sy*sz + cy*sx*cz;
  const r20 = sy*cx,             r21 = -sx,         r22 = cy*cx;
  return [r00*scale, r10*scale, r20*scale, 0,
          r01*scale, r11*scale, r21*scale, 0,
          r02*scale, r12*scale, r22*scale, 0,
          x, y, z, 1];
}
