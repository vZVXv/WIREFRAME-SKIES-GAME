/**
 * @license
 * Wireframe Skies 3D WebGL Engine (js/engine.js)
 * Lightweight WebGL2/WebGL1 math, scene graph & shader renderer derived from Three.js r149 (MIT).
 * Copyright 2010-2023 Three.js Authors · Trimmed for Wireframe Skies (SPDX-License-Identifier: MIT)
 */
(function (global, factory) {
typeof exports === 'object' && typeof module !== 'undefined'
? factory(exports)
: typeof define === 'function' && define.amd
? define(['exports'], factory)
: factory((global = typeof globalThis !== 'undefined' ? globalThis : global || self).THREE = {});
}(this, function (exports) {
'use strict';
const REVISION = '149-ws';
const NoBlending = 0, NormalBlending = 1, AdditiveBlending = 2, SubtractiveBlending = 3, MultiplyBlending = 4;
const FrontSide = 0, BackSide = 1, DoubleSide = 2;
const RepeatWrapping = 1000, ClampToEdgeWrapping = 1001, MirroredRepeatWrapping = 1002;
const NearestFilter = 1003, LinearFilter = 1006, LinearMipmapLinearFilter = 1008;
const StaticDrawUsage = 35044, DynamicDrawUsage = 35048, StreamDrawUsage = 35040;
const DEG2RAD = Math.PI / 180;
function clampVal(x, min, max) { return Math.max(min, Math.min(max, x)); }
function isPow2(v) { return (v & (v - 1)) === 0 && v !== 0; }
function needsUint32(arr) { for (let i = arr.length - 1; i >= 0; --i) if (arr[i] >= 65535) return true; return false; }
class EventDispatcher {
addEventListener(type, fn) {
if (!this._listeners) this._listeners = {};
const list = this._listeners[type] || (this._listeners[type] = []);
if (list.indexOf(fn) === -1) list.push(fn);
}
removeEventListener(type, fn) {
const list = this._listeners && this._listeners[type];
if (!list) return;
const idx = list.indexOf(fn);
if (idx !== -1) list.splice(idx, 1);
}
dispatchEvent(event) {
const list = this._listeners && this._listeners[event.type];
if (!list) return;
event.target = this;
const copy = list.slice(0);
for (let i = 0; i < copy.length; i++) copy[i].call(this, event);
event.target = null;
}
}
class Vector2 {
constructor(x = 0, y = 0) { this.x = x; this.y = y; }
set(x, y) { this.x = x; this.y = y; return this; }
setScalar(s) { this.x = s; this.y = s; return this; }
clone() { return new Vector2(this.x, this.y); }
copy(v) { this.x = v.x; this.y = v.y; return this; }
add(v) { this.x += v.x; this.y += v.y; return this; }
sub(v) { this.x -= v.x; this.y -= v.y; return this; }
multiplyScalar(s) { this.x *= s; this.y *= s; return this; }
divideScalar(s) { return this.multiplyScalar(1 / s); }
lengthSq() { return this.x * this.x + this.y * this.y; }
length() { return Math.sqrt(this.x * this.x + this.y * this.y); }
normalize() { return this.divideScalar(this.length() || 1); }
lerp(v, a) { this.x += (v.x - this.x) * a; this.y += (v.y - this.y) * a; return this; }
equals(v) { return v.x === this.x && v.y === this.y; }
fromArray(a, o = 0) { this.x = a[o]; this.y = a[o + 1]; return this; }
toArray(a = [], o = 0) { a[o] = this.x; a[o + 1] = this.y; return a; }
}
Vector2.prototype.isVector2 = true;
class Vector4 {
constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; }
clone() { return new Vector4(this.x, this.y, this.z, this.w); }
copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; this.w = v.w !== undefined ? v.w : 1; return this; }
equals(v) { return v.x === this.x && v.y === this.y && v.z === this.z && v.w === this.w; }
fromArray(a, o = 0) { this.x = a[o]; this.y = a[o + 1]; this.z = a[o + 2]; this.w = a[o + 3]; return this; }
toArray(a = [], o = 0) { a[o] = this.x; a[o + 1] = this.y; a[o + 2] = this.z; a[o + 3] = this.w; return a; }
}
Vector4.prototype.isVector4 = true;
class Quaternion {
constructor(x = 0, y = 0, z = 0, w = 1) {
this._x = x; this._y = y; this._z = z; this._w = w;
}
get x() { return this._x; } set x(v) { this._x = v; this._onChangeCallback(); }
get y() { return this._y; } set y(v) { this._y = v; this._onChangeCallback(); }
get z() { return this._z; } set z(v) { this._z = v; this._onChangeCallback(); }
get w() { return this._w; } set w(v) { this._w = v; this._onChangeCallback(); }
set(x, y, z, w) { this._x = x; this._y = y; this._z = z; this._w = w; this._onChangeCallback(); return this; }
clone() { return new Quaternion(this._x, this._y, this._z, this._w); }
copy(q) { this._x = q.x; this._y = q.y; this._z = q.z; this._w = q.w; this._onChangeCallback(); return this; }
identity() { return this.set(0, 0, 0, 1); }
invert() { this._x *= -1; this._y *= -1; this._z *= -1; this._onChangeCallback(); return this; }
conjugate() { return this.invert(); }
normalize() {
let l = Math.sqrt(this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w);
if (l === 0) { this._x = 0; this._y = 0; this._z = 0; this._w = 1; }
else { l = 1 / l; this._x *= l; this._y *= l; this._z *= l; this._w *= l; }
this._onChangeCallback(); return this;
}
setFromAxisAngle(axis, angle) {
const h = angle * 0.5, s = Math.sin(h);
this._x = axis.x * s; this._y = axis.y * s; this._z = axis.z * s; this._w = Math.cos(h);
this._onChangeCallback(); return this;
}
setFromEuler(euler, update) {
const x = euler._x, y = euler._y, z = euler._z, ord = euler._order;
const c1 = Math.cos(x * 0.5), c2 = Math.cos(y * 0.5), c3 = Math.cos(z * 0.5);
const s1 = Math.sin(x * 0.5), s2 = Math.sin(y * 0.5), s3 = Math.sin(z * 0.5);
switch (ord) {
case 'XYZ': this._x = s1 * c2 * c3 + c1 * s2 * s3; this._y = c1 * s2 * c3 - s1 * c2 * s3; this._z = c1 * c2 * s3 + s1 * s2 * c3; this._w = c1 * c2 * c3 - s1 * s2 * s3; break;
case 'YXZ': this._x = s1 * c2 * c3 + c1 * s2 * s3; this._y = c1 * s2 * c3 - s1 * c2 * s3; this._z = c1 * c2 * s3 - s1 * s2 * c3; this._w = c1 * c2 * c3 + s1 * s2 * s3; break;
case 'ZXY': this._x = s1 * c2 * c3 - c1 * s2 * s3; this._y = c1 * s2 * c3 + s1 * c2 * s3; this._z = c1 * c2 * s3 + s1 * s2 * c3; this._w = c1 * c2 * c3 - s1 * s2 * s3; break;
case 'ZYX': this._x = s1 * c2 * c3 - c1 * s2 * s3; this._y = c1 * s2 * c3 + s1 * c2 * s3; this._z = c1 * c2 * s3 - s1 * s2 * c3; this._w = c1 * c2 * c3 + s1 * s2 * s3; break;
case 'YZX': this._x = s1 * c2 * c3 + c1 * s2 * s3; this._y = c1 * s2 * c3 + s1 * c2 * s3; this._z = c1 * c2 * s3 - s1 * s2 * c3; this._w = c1 * c2 * c3 - s1 * s2 * s3; break;
case 'XZY': this._x = s1 * c2 * c3 - c1 * s2 * s3; this._y = c1 * s2 * c3 - s1 * c2 * s3; this._z = c1 * c2 * s3 + s1 * s2 * c3; this._w = c1 * c2 * c3 + s1 * s2 * s3; break;
}
if (update !== false) this._onChangeCallback();
return this;
}
setFromRotationMatrix(m) {
const te = m.elements;
const m11 = te[0], m12 = te[4], m13 = te[8];
const m21 = te[1], m22 = te[5], m23 = te[9];
const m31 = te[2], m32 = te[6], m33 = te[10];
const trace = m11 + m22 + m33;
if (trace > 0) {
const s = 0.5 / Math.sqrt(trace + 1.0);
this._w = 0.25 / s; this._x = (m32 - m23) * s; this._y = (m13 - m31) * s; this._z = (m21 - m12) * s;
} else if (m11 > m22 && m11 > m33) {
const s = 2.0 * Math.sqrt(1.0 + m11 - m22 - m33);
this._w = (m32 - m23) / s; this._x = 0.25 * s; this._y = (m12 + m21) / s; this._z = (m13 + m31) / s;
} else if (m22 > m33) {
const s = 2.0 * Math.sqrt(1.0 + m22 - m11 - m33);
this._w = (m13 - m31) / s; this._x = (m12 + m21) / s; this._y = 0.25 * s; this._z = (m23 + m32) / s;
} else {
const s = 2.0 * Math.sqrt(1.0 + m33 - m11 - m22);
this._w = (m21 - m12) / s; this._x = (m13 + m31) / s; this._y = (m23 + m32) / s; this._z = 0.25 * s;
}
this._onChangeCallback(); return this;
}
multiply(q) { return this.multiplyQuaternions(this, q); }
premultiply(q) { return this.multiplyQuaternions(q, this); }
multiplyQuaternions(a, b) {
const qax = a._x, qay = a._y, qaz = a._z, qaw = a._w;
const qbx = b._x, qby = b._y, qbz = b._z, qbw = b._w;
this._x = qax * qbw + qaw * qbx + qay * qbz - qaz * qby;
this._y = qay * qbw + qaw * qby + qaz * qbx - qax * qbz;
this._z = qaz * qbw + qaw * qbz + qax * qby - qay * qbx;
this._w = qaw * qbw - qax * qbx - qay * qby - qaz * qbz;
this._onChangeCallback(); return this;
}
_onChange(cb) { this._onChangeCallback = cb; return this; }
_onChangeCallback() {}
}
Quaternion.prototype.isQuaternion = true;
const _qTmp = new Quaternion();
class Vector3 {
constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
set(x, y, z) { if (z === undefined) z = this.z; this.x = x; this.y = y; this.z = z; return this; }
setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
setX(x) { this.x = x; return this; }
setY(y) { this.y = y; return this; }
setZ(z) { this.z = z; return this; }
clone() { return new Vector3(this.x, this.y, this.z); }
copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
addScalar(s) { this.x += s; this.y += s; this.z += s; return this; }
addVectors(a, b) { this.x = a.x + b.x; this.y = a.y + b.y; this.z = a.z + b.z; return this; }
addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
subScalar(s) { this.x -= s; this.y -= s; this.z -= s; return this; }
subVectors(a, b) { this.x = a.x - b.x; this.y = a.y - b.y; this.z = a.z - b.z; return this; }
multiply(v) { this.x *= v.x; this.y *= v.y; this.z *= v.z; return this; }
multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
divide(v) { this.x /= v.x; this.y /= v.y; this.z /= v.z; return this; }
divideScalar(s) { return this.multiplyScalar(1 / s); }
applyAxisAngle(axis, angle) { return this.applyQuaternion(_qTmp.setFromAxisAngle(axis, angle)); }
applyMatrix3(m) {
const x = this.x, y = this.y, z = this.z, e = m.elements;
this.x = e[0] * x + e[3] * y + e[6] * z;
this.y = e[1] * x + e[4] * y + e[7] * z;
this.z = e[2] * x + e[5] * y + e[8] * z;
return this;
}
applyNormalMatrix(m) { return this.applyMatrix3(m).normalize(); }
applyMatrix4(m) {
const x = this.x, y = this.y, z = this.z, e = m.elements;
const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
this.x = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
this.y = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
this.z = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
return this;
}
applyQuaternion(q) {
const x = this.x, y = this.y, z = this.z;
const qx = q._x, qy = q._y, qz = q._z, qw = q._w;
const ix = qw * x + qy * z - qz * y;
const iy = qw * y + qz * x - qx * z;
const iz = qw * z + qx * y - qy * x;
const iw = -qx * x - qy * y - qz * z;
this.x = ix * qw + iw * -qx + iy * -qz - iz * -qy;
this.y = iy * qw + iw * -qy + iz * -qx - ix * -qz;
this.z = iz * qw + iw * -qz + ix * -qy - iy * -qx;
return this;
}
project(cam) { return this.applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix); }
unproject(cam) { return this.applyMatrix4(cam.projectionMatrixInverse).applyMatrix4(cam.matrixWorld); }
transformDirection(m) {
const x = this.x, y = this.y, z = this.z, e = m.elements;
this.x = e[0] * x + e[4] * y + e[8] * z;
this.y = e[1] * x + e[5] * y + e[9] * z;
this.z = e[2] * x + e[6] * y + e[10] * z;
return this.normalize();
}
min(v) { this.x = Math.min(this.x, v.x); this.y = Math.min(this.y, v.y); this.z = Math.min(this.z, v.z); return this; }
max(v) { this.x = Math.max(this.x, v.x); this.y = Math.max(this.y, v.y); this.z = Math.max(this.z, v.z); return this; }
clamp(min, max) {
this.x = Math.max(min.x, Math.min(max.x, this.x));
this.y = Math.max(min.y, Math.min(max.y, this.y));
this.z = Math.max(min.z, Math.min(max.z, this.z));
return this;
}
floor() { this.x = Math.floor(this.x); this.y = Math.floor(this.y); this.z = Math.floor(this.z); return this; }
ceil() { this.x = Math.ceil(this.x); this.y = Math.ceil(this.y); this.z = Math.ceil(this.z); return this; }
round() { this.x = Math.round(this.x); this.y = Math.round(this.y); this.z = Math.round(this.z); return this; }
negate() { this.x = -this.x; this.y = -this.y; this.z = -this.z; return this; }
dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
length() { return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z); }
normalize() { return this.divideScalar(this.length() || 1); }
setLength(l) { return this.normalize().multiplyScalar(l); }
lerp(v, a) { this.x += (v.x - this.x) * a; this.y += (v.y - this.y) * a; this.z += (v.z - this.z) * a; return this; }
lerpVectors(a, b, t) { this.x = a.x + (b.x - a.x) * t; this.y = a.y + (b.y - a.y) * t; this.z = a.z + (b.z - a.z) * t; return this; }
cross(v) { return this.crossVectors(this, v); }
crossVectors(a, b) {
const ax = a.x, ay = a.y, az = a.z, bx = b.x, by = b.y, bz = b.z;
this.x = ay * bz - az * by;
this.y = az * bx - ax * bz;
this.z = ax * by - ay * bx;
return this;
}
angleTo(v) {
const d = Math.sqrt(this.lengthSq() * v.lengthSq());
return d === 0 ? Math.PI * 0.5 : Math.acos(clampVal(this.dot(v) / d, -1, 1));
}
distanceTo(v) { return Math.sqrt(this.distanceToSquared(v)); }
distanceToSquared(v) { const dx = this.x - v.x, dy = this.y - v.y, dz = this.z - v.z; return dx * dx + dy * dy + dz * dz; }
setFromMatrixPosition(m) { const e = m.elements; this.x = e[12]; this.y = e[13]; this.z = e[14]; return this; }
setFromMatrixColumn(m, idx) { return this.fromArray(m.elements, idx * 4); }
equals(v) { return v.x === this.x && v.y === this.y && v.z === this.z; }
fromArray(a, o = 0) { this.x = a[o]; this.y = a[o + 1]; this.z = a[o + 2]; return this; }
toArray(a = [], o = 0) { a[o] = this.x; a[o + 1] = this.y; a[o + 2] = this.z; return a; }
fromBufferAttribute(attr, idx) { this.x = attr.getX(idx); this.y = attr.getY(idx); this.z = attr.getZ(idx); return this; }
}
Vector3.prototype.isVector3 = true;
class Matrix3 {
constructor() { this.elements = [1, 0, 0, 0, 1, 0, 0, 0, 1]; }
set(n11, n12, n13, n21, n22, n23, n31, n32, n33) {
const te = this.elements;
te[0] = n11; te[1] = n21; te[2] = n31;
te[3] = n12; te[4] = n22; te[5] = n32;
te[6] = n13; te[7] = n23; te[8] = n33;
return this;
}
identity() { return this.set(1, 0, 0, 0, 1, 0, 0, 0, 1); }
copy(m) { const te = this.elements, me = m.elements; for (let i = 0; i < 9; i++) te[i] = me[i]; return this; }
setFromMatrix4(m) {
const me = m.elements;
return this.set(me[0], me[4], me[8], me[1], me[5], me[9], me[2], me[6], me[10]);
}
invert() {
const te = this.elements;
const n11 = te[0], n21 = te[1], n31 = te[2], n12 = te[3], n22 = te[4], n32 = te[5], n13 = te[6], n23 = te[7], n33 = te[8];
const t11 = n33 * n22 - n32 * n23, t12 = n32 * n13 - n33 * n12, t13 = n23 * n12 - n22 * n13;
const det = n11 * t11 + n21 * t12 + n31 * t13;
if (det === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0);
const d = 1 / det;
te[0] = t11 * d; te[1] = (n31 * n23 - n33 * n21) * d; te[2] = (n32 * n21 - n31 * n22) * d;
te[3] = t12 * d; te[4] = (n33 * n11 - n31 * n13) * d; te[5] = (n31 * n12 - n32 * n11) * d;
te[6] = t13 * d; te[7] = (n21 * n13 - n23 * n11) * d; te[8] = (n22 * n11 - n21 * n12) * d;
return this;
}
transpose() {
const m = this.elements; let t;
t = m[1]; m[1] = m[3]; m[3] = t;
t = m[2]; m[2] = m[6]; m[6] = t;
t = m[5]; m[5] = m[7]; m[7] = t;
return this;
}
getNormalMatrix(m4) { return this.setFromMatrix4(m4).invert().transpose(); }
}
Matrix3.prototype.isMatrix3 = true;
const _mV1 = new Vector3(), _mX = new Vector3(), _mY = new Vector3(), _mZ = new Vector3();
const _mZero = new Vector3(0, 0, 0), _mOne = new Vector3(1, 1, 1);
class Matrix4 {
constructor() {
this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}
set(n11, n12, n13, n14, n21, n22, n23, n24, n31, n32, n33, n34, n41, n42, n43, n44) {
const te = this.elements;
te[0] = n11; te[4] = n12; te[8]  = n13; te[12] = n14;
te[1] = n21; te[5] = n22; te[9]  = n23; te[13] = n24;
te[2] = n31; te[6] = n32; te[10] = n33; te[14] = n34;
te[3] = n41; te[7] = n42; te[11] = n43; te[15] = n44;
return this;
}
identity() { return this.set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); }
clone() { return new Matrix4().fromArray(this.elements); }
copy(m) { const te = this.elements, me = m.elements; for (let i = 0; i < 16; i++) te[i] = me[i]; return this; }
copyPosition(m) { const te = this.elements, me = m.elements; te[12] = me[12]; te[13] = me[13]; te[14] = me[14]; return this; }
extractRotation(m) {
const te = this.elements, me = m.elements;
const sx = 1 / _mV1.setFromMatrixColumn(m, 0).length();
const sy = 1 / _mV1.setFromMatrixColumn(m, 1).length();
const sz = 1 / _mV1.setFromMatrixColumn(m, 2).length();
te[0] = me[0] * sx; te[1] = me[1] * sx; te[2]  = me[2] * sx;  te[3] = 0;
te[4] = me[4] * sy; te[5] = me[5] * sy; te[6]  = me[6] * sy;  te[7] = 0;
te[8] = me[8] * sz; te[9] = me[9] * sz; te[10] = me[10] * sz; te[11] = 0;
te[12] = 0; te[13] = 0; te[14] = 0; te[15] = 1;
return this;
}
makeRotationFromQuaternion(q) { return this.compose(_mZero, q, _mOne); }
lookAt(eye, target, up) {
const te = this.elements;
_mZ.subVectors(eye, target);
if (_mZ.lengthSq() === 0) _mZ.z = 1;
_mZ.normalize();
_mX.crossVectors(up, _mZ);
if (_mX.lengthSq() === 0) {
if (Math.abs(up.z) === 1) _mZ.x += 0.0001;
else _mZ.z += 0.0001;
_mZ.normalize();
_mX.crossVectors(up, _mZ);
}
_mX.normalize();
_mY.crossVectors(_mZ, _mX);
te[0] = _mX.x; te[4] = _mY.x; te[8]  = _mZ.x;
te[1] = _mX.y; te[5] = _mY.y; te[9]  = _mZ.y;
te[2] = _mX.z; te[6] = _mY.z; te[10] = _mZ.z;
return this;
}
multiply(m) { return this.multiplyMatrices(this, m); }
premultiply(m) { return this.multiplyMatrices(m, this); }
multiplyMatrices(a, b) {
const ae = a.elements, be = b.elements, te = this.elements;
const a11 = ae[0], a12 = ae[4], a13 = ae[8],  a14 = ae[12];
const a21 = ae[1], a22 = ae[5], a23 = ae[9],  a24 = ae[13];
const a31 = ae[2], a32 = ae[6], a33 = ae[10], a34 = ae[14];
const a41 = ae[3], a42 = ae[7], a43 = ae[11], a44 = ae[15];
const b11 = be[0], b12 = be[4], b13 = be[8],  b14 = be[12];
const b21 = be[1], b22 = be[5], b23 = be[9],  b24 = be[13];
const b31 = be[2], b32 = be[6], b33 = be[10], b34 = be[14];
const b41 = be[3], b42 = be[7], b43 = be[11], b44 = be[15];
te[0]  = a11 * b11 + a12 * b21 + a13 * b31 + a14 * b41;
te[4]  = a11 * b12 + a12 * b22 + a13 * b32 + a14 * b42;
te[8]  = a11 * b13 + a12 * b23 + a13 * b33 + a14 * b43;
te[12] = a11 * b14 + a12 * b24 + a13 * b34 + a14 * b44;
te[1]  = a21 * b11 + a22 * b21 + a23 * b31 + a24 * b41;
te[5]  = a21 * b12 + a22 * b22 + a23 * b32 + a24 * b42;
te[9]  = a21 * b13 + a22 * b23 + a23 * b33 + a24 * b43;
te[13] = a21 * b14 + a22 * b24 + a23 * b34 + a24 * b44;
te[2]  = a31 * b11 + a32 * b21 + a33 * b31 + a34 * b41;
te[6]  = a31 * b12 + a32 * b22 + a33 * b32 + a34 * b42;
te[10] = a31 * b13 + a32 * b23 + a33 * b33 + a34 * b43;
te[14] = a31 * b14 + a32 * b24 + a33 * b34 + a34 * b44;
te[3]  = a41 * b11 + a42 * b21 + a43 * b31 + a44 * b41;
te[7]  = a41 * b12 + a42 * b22 + a43 * b32 + a44 * b42;
te[11] = a41 * b13 + a42 * b23 + a43 * b33 + a44 * b43;
te[15] = a41 * b14 + a42 * b24 + a43 * b34 + a44 * b44;
return this;
}
invert() {
const te = this.elements;
const n11 = te[0], n21 = te[1], n31 = te[2], n41 = te[3];
const n12 = te[4], n22 = te[5], n32 = te[6], n42 = te[7];
const n13 = te[8], n23 = te[9], n33 = te[10], n43 = te[11];
const n14 = te[12], n24 = te[13], n34 = te[14], n44 = te[15];
const t11 = n23 * n34 * n42 - n24 * n33 * n42 + n24 * n32 * n43 - n22 * n34 * n43 - n23 * n32 * n44 + n22 * n33 * n44;
const t12 = n14 * n33 * n42 - n13 * n34 * n42 - n14 * n32 * n43 + n12 * n34 * n43 + n13 * n32 * n44 - n12 * n33 * n44;
const t13 = n13 * n24 * n42 - n14 * n23 * n42 + n14 * n22 * n43 - n12 * n24 * n43 - n13 * n22 * n44 + n12 * n23 * n44;
const t14 = n14 * n23 * n32 - n13 * n24 * n32 - n14 * n22 * n33 + n12 * n24 * n33 + n13 * n22 * n34 - n12 * n23 * n34;
const det = n11 * t11 + n21 * t12 + n31 * t13 + n41 * t14;
if (det === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
const d = 1 / det;
te[0]  = t11 * d;
te[1]  = (n24 * n33 * n41 - n23 * n34 * n41 - n24 * n31 * n43 + n21 * n34 * n43 + n23 * n31 * n44 - n21 * n33 * n44) * d;
te[2]  = (n22 * n34 * n41 - n24 * n32 * n41 + n24 * n31 * n42 - n21 * n34 * n42 - n22 * n31 * n44 + n21 * n32 * n44) * d;
te[3]  = (n23 * n32 * n41 - n22 * n33 * n41 - n23 * n31 * n42 + n21 * n33 * n42 + n22 * n31 * n43 - n21 * n32 * n43) * d;
te[4]  = t12 * d;
te[5]  = (n13 * n34 * n41 - n14 * n33 * n41 + n14 * n31 * n43 - n11 * n34 * n43 - n13 * n31 * n44 + n11 * n33 * n44) * d;
te[6]  = (n14 * n32 * n41 - n12 * n34 * n41 - n14 * n31 * n42 + n11 * n34 * n42 + n12 * n31 * n44 - n11 * n32 * n44) * d;
te[7]  = (n12 * n33 * n41 - n13 * n32 * n41 + n13 * n31 * n42 - n11 * n33 * n42 - n12 * n31 * n43 + n11 * n32 * n43) * d;
te[8]  = t13 * d;
te[9]  = (n14 * n23 * n41 - n13 * n24 * n41 - n14 * n21 * n43 + n11 * n24 * n43 + n13 * n21 * n44 - n11 * n23 * n44) * d;
te[10] = (n12 * n24 * n41 - n14 * n22 * n41 + n14 * n21 * n42 - n11 * n24 * n42 - n12 * n21 * n44 + n11 * n22 * n44) * d;
te[11] = (n13 * n22 * n41 - n12 * n23 * n41 - n13 * n21 * n42 + n11 * n23 * n42 + n12 * n21 * n43 - n11 * n22 * n43) * d;
te[12] = t14 * d;
te[13] = (n13 * n24 * n31 - n14 * n23 * n31 + n14 * n21 * n33 - n11 * n24 * n33 - n13 * n21 * n34 + n11 * n23 * n34) * d;
te[14] = (n14 * n22 * n31 - n12 * n24 * n31 - n14 * n21 * n32 + n11 * n24 * n32 + n12 * n21 * n34 - n11 * n22 * n34) * d;
te[15] = (n12 * n23 * n31 - n13 * n22 * n31 + n13 * n21 * n32 - n11 * n23 * n32 - n12 * n21 * n33 + n11 * n22 * n33) * d;
return this;
}
getMaxScaleOnAxis() {
const te = this.elements;
const sx = te[0] * te[0] + te[1] * te[1] + te[2] * te[2];
const sy = te[4] * te[4] + te[5] * te[5] + te[6] * te[6];
const sz = te[8] * te[8] + te[9] * te[9] + te[10] * te[10];
return Math.sqrt(Math.max(sx, sy, sz));
}
makeTranslation(x, y, z) { return this.set(1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z, 0, 0, 0, 1); }
makeRotationX(t) { const c = Math.cos(t), s = Math.sin(t); return this.set(1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1); }
makeRotationY(t) { const c = Math.cos(t), s = Math.sin(t); return this.set(c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1); }
makeRotationZ(t) { const c = Math.cos(t), s = Math.sin(t); return this.set(c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); }
makeScale(x, y, z) { return this.set(x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1); }
compose(pos, quat, scl) {
const te = this.elements;
const x = quat._x, y = quat._y, z = quat._z, w = quat._w;
const x2 = x + x, y2 = y + y, z2 = z + z;
const xx = x * x2, xy = x * y2, xz = x * z2;
const yy = y * y2, yz = y * z2, zz = z * z2;
const wx = w * x2, wy = w * y2, wz = w * z2;
const sx = scl.x, sy = scl.y, sz = scl.z;
te[0] = (1 - (yy + zz)) * sx; te[1] = (xy + wz) * sx;       te[2]  = (xz - wy) * sx;       te[3]  = 0;
te[4] = (xy - wz) * sy;       te[5] = (1 - (xx + zz)) * sy; te[6]  = (yz + wx) * sy;       te[7]  = 0;
te[8] = (xz + wy) * sz;       te[9] = (yz - wx) * sz;       te[10] = (1 - (xx + yy)) * sz; te[11] = 0;
te[12] = pos.x; te[13] = pos.y; te[14] = pos.z; te[15] = 1;
return this;
}
makePerspective(left, right, top, bottom, near, far) {
const te = this.elements;
const x = 2 * near / (right - left), y = 2 * near / (top - bottom);
const a = (right + left) / (right - left), b = (top + bottom) / (top - bottom);
const c = -(far + near) / (far - near), d = -2 * far * near / (far - near);
te[0] = x; te[4] = 0; te[8]  = a;  te[12] = 0;
te[1] = 0; te[5] = y; te[9]  = b;  te[13] = 0;
te[2] = 0; te[6] = 0; te[10] = c;  te[14] = d;
te[3] = 0; te[7] = 0; te[11] = -1; te[15] = 0;
return this;
}
fromArray(a, o = 0) { for (let i = 0; i < 16; i++) this.elements[i] = a[i + o]; return this; }
toArray(a = [], o = 0) { const te = this.elements; for (let i = 0; i < 16; i++) a[o + i] = te[i]; return a; }
}
Matrix4.prototype.isMatrix4 = true;
const _eM = new Matrix4();
class Euler {
constructor(x = 0, y = 0, z = 0, order = 'XYZ') {
this._x = x; this._y = y; this._z = z; this._order = order;
}
get x() { return this._x; } set x(v) { this._x = v; this._onChangeCallback(); }
get y() { return this._y; } set y(v) { this._y = v; this._onChangeCallback(); }
get z() { return this._z; } set z(v) { this._z = v; this._onChangeCallback(); }
get order() { return this._order; } set order(v) { this._order = v; this._onChangeCallback(); }
set(x, y, z, order = this._order) { this._x = x; this._y = y; this._z = z; this._order = order; this._onChangeCallback(); return this; }
copy(e) { this._x = e._x; this._y = e._y; this._z = e._z; this._order = e._order; this._onChangeCallback(); return this; }
setFromRotationMatrix(m, order = this._order, update = true) {
const te = m.elements;
const m11 = te[0], m12 = te[4], m13 = te[8];
const m21 = te[1], m22 = te[5], m23 = te[9];
const m31 = te[2], m32 = te[6], m33 = te[10];
switch (order) {
case 'XYZ':
this._y = Math.asin(clampVal(m13, -1, 1));
if (Math.abs(m13) < 0.9999999) { this._x = Math.atan2(-m23, m33); this._z = Math.atan2(-m12, m11); }
else { this._x = Math.atan2(m32, m22); this._z = 0; }
break;
case 'YXZ':
this._x = Math.asin(-clampVal(m23, -1, 1));
if (Math.abs(m23) < 0.9999999) { this._y = Math.atan2(m13, m33); this._z = Math.atan2(m21, m22); }
else { this._y = Math.atan2(-m31, m11); this._z = 0; }
break;
case 'ZXY':
this._x = Math.asin(clampVal(m32, -1, 1));
if (Math.abs(m32) < 0.9999999) { this._y = Math.atan2(-m31, m33); this._z = Math.atan2(-m12, m22); }
else { this._y = 0; this._z = Math.atan2(m21, m11); }
break;
case 'ZYX':
this._y = Math.asin(-clampVal(m31, -1, 1));
if (Math.abs(m31) < 0.9999999) { this._x = Math.atan2(m32, m33); this._z = Math.atan2(m21, m11); }
else { this._x = 0; this._z = Math.atan2(-m12, m22); }
break;
case 'YZX':
this._z = Math.asin(clampVal(m21, -1, 1));
if (Math.abs(m21) < 0.9999999) { this._x = Math.atan2(-m23, m22); this._y = Math.atan2(-m31, m11); }
else { this._x = 0; this._y = Math.atan2(m13, m33); }
break;
case 'XZY':
this._z = Math.asin(-clampVal(m12, -1, 1));
if (Math.abs(m12) < 0.9999999) { this._x = Math.atan2(m32, m22); this._y = Math.atan2(m13, m11); }
else { this._x = Math.atan2(-m23, m33); this._y = 0; }
break;
}
this._order = order;
if (update) this._onChangeCallback();
return this;
}
setFromQuaternion(q, order, update) { _eM.makeRotationFromQuaternion(q); return this.setFromRotationMatrix(_eM, order, update); }
_onChange(cb) { this._onChangeCallback = cb; return this; }
_onChangeCallback() {}
}
Euler.prototype.isEuler = true;
class Color {
constructor(r, g, b) {
this.r = 1; this.g = 1; this.b = 1;
if (g === undefined && b === undefined) this.set(r);
else this.setRGB(r, g, b);
}
set(val) {
if (val && val.isColor) this.copy(val);
else if (typeof val === 'number') this.setHex(val);
else if (typeof val === 'string') this.setStyle(val);
return this;
}
setHex(hex) {
hex = Math.floor(hex);
this.r = ((hex >> 16) & 255) / 255;
this.g = ((hex >> 8) & 255) / 255;
this.b = (hex & 255) / 255;
return this;
}
setRGB(r, g, b) { this.r = r; this.g = g; this.b = b; return this; }
setStyle(str) {
let m;
if ((m = /^#([A-Fa-f\d]+)$/.exec(str))) {
const h = m[1];
if (h.length === 3) {
this.r = parseInt(h[0] + h[0], 16) / 255;
this.g = parseInt(h[1] + h[1], 16) / 255;
this.b = parseInt(h[2] + h[2], 16) / 255;
} else if (h.length >= 6) {
this.r = parseInt(h.slice(0, 2), 16) / 255;
this.g = parseInt(h.slice(2, 4), 16) / 255;
this.b = parseInt(h.slice(4, 6), 16) / 255;
}
} else if ((m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(str))) {
this.r = Math.min(255, parseInt(m[1], 10)) / 255;
this.g = Math.min(255, parseInt(m[2], 10)) / 255;
this.b = Math.min(255, parseInt(m[3], 10)) / 255;
}
return this;
}
clone() { return new Color(this.r, this.g, this.b); }
copy(c) { this.r = c.r; this.g = c.g; this.b = c.b; return this; }
getHex() {
return (Math.round(clampVal(this.r * 255, 0, 255)) << 16) |
(Math.round(clampVal(this.g * 255, 0, 255)) << 8) |
Math.round(clampVal(this.b * 255, 0, 255));
}
getHexString() { return ('000000' + this.getHex().toString(16)).slice(-6); }
getStyle() { return `rgb(${(this.r * 255) | 0},${(this.g * 255) | 0},${(this.b * 255) | 0})`; }
add(c) { this.r += c.r; this.g += c.g; this.b += c.b; return this; }
multiplyScalar(s) { this.r *= s; this.g *= s; this.b *= s; return this; }
lerp(c, a) { this.r += (c.r - this.r) * a; this.g += (c.g - this.g) * a; this.b += (c.b - this.b) * a; return this; }
lerpColors(c1, c2, a) { this.r = c1.r + (c2.r - c1.r) * a; this.g = c1.g + (c2.g - c1.g) * a; this.b = c1.b + (c2.b - c1.b) * a; return this; }
equals(c) { return c.r === this.r && c.g === this.g && c.b === this.b; }
fromArray(a, o = 0) { this.r = a[o]; this.g = a[o + 1]; this.b = a[o + 2]; return this; }
toArray(a = [], o = 0) { a[o] = this.r; a[o + 1] = this.g; a[o + 2] = this.b; return a; }
}
Color.prototype.isColor = true;
const _bV = new Vector3();
class Box3 {
constructor(min = new Vector3(Infinity, Infinity, Infinity), max = new Vector3(-Infinity, -Infinity, -Infinity)) {
this.min = min; this.max = max;
}
set(min, max) { this.min.copy(min); this.max.copy(max); return this; }
makeEmpty() { this.min.set(Infinity, Infinity, Infinity); this.max.set(-Infinity, -Infinity, -Infinity); return this; }
isEmpty() { return this.max.x < this.min.x || this.max.y < this.min.y || this.max.z < this.min.z; }
setFromBufferAttribute(attr) {
let minX = Infinity, minY = Infinity, minZ = Infinity;
let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
for (let i = 0, l = attr.count; i < l; i++) {
const x = attr.getX(i), y = attr.getY(i), z = attr.getZ(i);
if (x < minX) minX = x; if (y < minY) minY = y; if (z < minZ) minZ = z;
if (x > maxX) maxX = x; if (y > maxY) maxY = y; if (z > maxZ) maxZ = z;
}
this.min.set(minX, minY, minZ); this.max.set(maxX, maxY, maxZ);
return this;
}
getCenter(t) { return this.isEmpty() ? t.set(0, 0, 0) : t.addVectors(this.min, this.max).multiplyScalar(0.5); }
expandByPoint(p) { this.min.min(p); this.max.max(p); return this; }
clone() { return new Box3().copy(this); }
copy(b) { this.min.copy(b.min); this.max.copy(b.max); return this; }
intersectsBox(b) {
return !(b.max.x < this.min.x || b.min.x > this.max.x || b.max.y < this.min.y || b.min.y > this.max.y || b.max.z < this.min.z || b.min.z > this.max.z);
}
}
Box3.prototype.isBox3 = true;
class Sphere {
constructor(center = new Vector3(), radius = -1) { this.center = center; this.radius = radius; }
set(c, r) { this.center.copy(c); this.radius = r; return this; }
copy(s) { this.center.copy(s.center); this.radius = s.radius; return this; }
clone() { return new Sphere().copy(this); }
isEmpty() { return this.radius < 0; }
applyMatrix4(m) { this.center.applyMatrix4(m); this.radius *= m.getMaxScaleOnAxis(); return this; }
translate(o) { this.center.add(o); return this; }
intersectsSphere(s) { const r = this.radius + s.radius; return s.center.distanceToSquared(this.center) <= r * r; }
}
Sphere.prototype.isSphere = true;
class Plane {
constructor(normal = new Vector3(1, 0, 0), constant = 0) { this.normal = normal; this.constant = constant; }
set(n, c) { this.normal.copy(n); this.constant = c; return this; }
setComponents(x, y, z, w) { this.normal.set(x, y, z); this.constant = w; return this; }
copy(p) { this.normal.copy(p.normal); this.constant = p.constant; return this; }
normalize() { const inv = 1 / this.normal.length(); this.normal.multiplyScalar(inv); this.constant *= inv; return this; }
distanceToPoint(p) { return this.normal.dot(p) + this.constant; }
clone() { return new Plane().copy(this); }
}
Plane.prototype.isPlane = true;
const _fSph = new Sphere();
class Frustum {
constructor(p0 = new Plane(), p1 = new Plane(), p2 = new Plane(), p3 = new Plane(), p4 = new Plane(), p5 = new Plane()) {
this.planes = [p0, p1, p2, p3, p4, p5];
}
setFromProjectionMatrix(m) {
const p = this.planes, me = m.elements;
const m0 = me[0], m1 = me[1], m2 = me[2], m3 = me[3];
const m4 = me[4], m5 = me[5], m6 = me[6], m7 = me[7];
const m8 = me[8], m9 = me[9], m10 = me[10], m11 = me[11];
const m12 = me[12], m13 = me[13], m14 = me[14], m15 = me[15];
p[0].setComponents(m3 - m0, m7 - m4, m11 - m8,  m15 - m12).normalize();
p[1].setComponents(m3 + m0, m7 + m4, m11 + m8,  m15 + m12).normalize();
p[2].setComponents(m3 + m1, m7 + m5, m11 + m9,  m15 + m13).normalize();
p[3].setComponents(m3 - m1, m7 - m5, m11 - m9,  m15 - m13).normalize();
p[4].setComponents(m3 - m2, m7 - m6, m11 - m10, m15 - m14).normalize();
p[5].setComponents(m3 + m2, m7 + m6, m11 + m10, m15 + m14).normalize();
return this;
}
intersectsSphere(s) {
const p = this.planes, c = s.center, nr = -s.radius;
for (let i = 0; i < 6; i++) if (p[i].distanceToPoint(c) < nr) return false;
return true;
}
intersectsObject(obj) {
const g = obj.geometry;
if (!g.boundingSphere) g.computeBoundingSphere();
_fSph.copy(g.boundingSphere).applyMatrix4(obj.matrixWorld);
return this.intersectsSphere(_fSph);
}
intersectsSprite(sprite) {
_fSph.center.set(0, 0, 0);
_fSph.radius = 0.7071067811865476;
_fSph.applyMatrix4(sprite.matrixWorld);
return this.intersectsSphere(_fSph);
}
intersectsBox(box) {
const p = this.planes;
for (let i = 0; i < 6; i++) {
const pl = p[i];
_bV.x = pl.normal.x > 0 ? box.max.x : box.min.x;
_bV.y = pl.normal.y > 0 ? box.max.y : box.min.y;
_bV.z = pl.normal.z > 0 ? box.max.z : box.min.z;
if (pl.distanceToPoint(_bV) < 0) return false;
}
return true;
}
containsPoint(pt) {
const p = this.planes;
for (let i = 0; i < 6; i++) if (p[i].distanceToPoint(pt) < 0) return false;
return true;
}
}
let _objId = 0;
const _oTarget = new Vector3(), _oPos = new Vector3(), _oM = new Matrix4(), _oQ = new Quaternion();
class Object3D extends EventDispatcher {
constructor() {
super();
this.id = _objId++;
this.name = '';
this.type = 'Object3D';
this.parent = null;
this.children = [];
this.up = new Vector3(0, 1, 0);
this.position = new Vector3();
this.rotation = new Euler();
this.quaternion = new Quaternion();
this.scale = new Vector3(1, 1, 1);
this.rotation._onChange(() => this.quaternion.setFromEuler(this.rotation, false));
this.quaternion._onChange(() => this.rotation.setFromQuaternion(this.quaternion, undefined, false));
this.modelViewMatrix = new Matrix4();
this.normalMatrix = new Matrix3();
this.matrix = new Matrix4();
this.matrixWorld = new Matrix4();
this.matrixAutoUpdate = true;
this.matrixWorldNeedsUpdate = false;
this.visible = true;
this.frustumCulled = true;
this.renderOrder = 0;
this.userData = {};
}
lookAt(x, y, z) {
if (x.isVector3) _oTarget.copy(x); else _oTarget.set(x, y, z);
const parent = this.parent;
this.updateWorldMatrix(true, false);
_oPos.setFromMatrixPosition(this.matrixWorld);
if (this.isCamera) _oM.lookAt(_oPos, _oTarget, this.up);
else _oM.lookAt(_oTarget, _oPos, this.up);
this.quaternion.setFromRotationMatrix(_oM);
if (parent) {
_oM.extractRotation(parent.matrixWorld);
_oQ.setFromRotationMatrix(_oM);
this.quaternion.premultiply(_oQ.invert());
}
}
add(obj) {
if (arguments.length > 1) { for (let i = 0; i < arguments.length; i++) this.add(arguments[i]); return this; }
if (obj && obj.isObject3D && obj !== this) {
if (obj.parent !== null) obj.parent.remove(obj);
obj.parent = this;
this.children.push(obj);
}
return this;
}
remove(obj) {
if (arguments.length > 1) { for (let i = 0; i < arguments.length; i++) this.remove(arguments[i]); return this; }
const idx = this.children.indexOf(obj);
if (idx !== -1) { obj.parent = null; this.children.splice(idx, 1); }
return this;
}
clear() {
for (let i = 0; i < this.children.length; i++) this.children[i].parent = null;
this.children.length = 0;
return this;
}
updateMatrix() {
this.matrix.compose(this.position, this.quaternion, this.scale);
this.matrixWorldNeedsUpdate = true;
}
updateMatrixWorld(force) {
if (this.matrixAutoUpdate) this.updateMatrix();
if (this.matrixWorldNeedsUpdate || force) {
if (this.parent === null) this.matrixWorld.copy(this.matrix);
else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
this.matrixWorldNeedsUpdate = false;
force = true;
}
const ch = this.children;
for (let i = 0, l = ch.length; i < l; i++) ch[i].updateMatrixWorld(force);
}
updateWorldMatrix(updateParents, updateChildren) {
const parent = this.parent;
if (updateParents && parent !== null) parent.updateWorldMatrix(true, false);
if (this.matrixAutoUpdate) this.updateMatrix();
if (parent === null) this.matrixWorld.copy(this.matrix);
else this.matrixWorld.multiplyMatrices(parent.matrixWorld, this.matrix);
if (updateChildren) {
const ch = this.children;
for (let i = 0, l = ch.length; i < l; i++) ch[i].updateWorldMatrix(false, true);
}
}
getWorldPosition(t) { this.updateWorldMatrix(true, false); return t.setFromMatrixPosition(this.matrixWorld); }
}
Object3D.prototype.isObject3D = true;
class Group extends Object3D {
constructor() { super(); this.type = 'Group'; }
}
Group.prototype.isGroup = true;
class Scene extends Object3D {
constructor() { super(); this.type = 'Scene'; this.background = null; }
}
Scene.prototype.isScene = true;
class Camera extends Object3D {
constructor() {
super();
this.type = 'Camera';
this.matrixWorldInverse = new Matrix4();
this.projectionMatrix = new Matrix4();
this.projectionMatrixInverse = new Matrix4();
}
updateMatrixWorld(force) {
super.updateMatrixWorld(force);
this.matrixWorldInverse.copy(this.matrixWorld).invert();
}
updateWorldMatrix(upP, upC) {
super.updateWorldMatrix(upP, upC);
this.matrixWorldInverse.copy(this.matrixWorld).invert();
}
}
Camera.prototype.isCamera = true;
class PerspectiveCamera extends Camera {
constructor(fov = 50, aspect = 1, near = 0.1, far = 2000) {
super();
this.type = 'PerspectiveCamera';
this.fov = fov; this.zoom = 1; this.near = near; this.far = far; this.aspect = aspect;
this.updateProjectionMatrix();
}
updateProjectionMatrix() {
const near = this.near;
const top = near * Math.tan(DEG2RAD * 0.5 * this.fov) / this.zoom;
const height = 2 * top, width = this.aspect * height, left = -0.5 * width;
this.projectionMatrix.makePerspective(left, left + width, top, top - height, near, this.far);
this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
}
}
PerspectiveCamera.prototype.isPerspectiveCamera = true;
const _baV = new Vector3();
class BufferAttribute {
constructor(array, itemSize, normalized = false) {
this.array = array;
this.itemSize = itemSize;
this.count = array !== undefined ? array.length / itemSize : 0;
this.normalized = normalized;
this.usage = StaticDrawUsage;
this.updateRange = { offset: 0, count: -1 };
this.version = 0;
}
set needsUpdate(v) { if (v === true) this.version++; }
setUsage(u) { this.usage = u; return this; }
getX(i) { return this.array[i * this.itemSize]; }
getY(i) { return this.array[i * this.itemSize + 1]; }
getZ(i) { return this.array[i * this.itemSize + 2]; }
setXYZ(i, x, y, z) { const o = i * this.itemSize; this.array[o] = x; this.array[o + 1] = y; this.array[o + 2] = z; return this; }
applyMatrix4(m) {
for (let i = 0, l = this.count; i < l; i++) {
_baV.fromBufferAttribute(this, i).applyMatrix4(m);
this.setXYZ(i, _baV.x, _baV.y, _baV.z);
}
return this;
}
applyNormalMatrix(m) {
for (let i = 0, l = this.count; i < l; i++) {
_baV.fromBufferAttribute(this, i).applyNormalMatrix(m);
this.setXYZ(i, _baV.x, _baV.y, _baV.z);
}
return this;
}
}
BufferAttribute.prototype.isBufferAttribute = true;
class Uint16BufferAttribute extends BufferAttribute {
constructor(array, itemSize, normalized) { super(new Uint16Array(array), itemSize, normalized); }
}
class Uint32BufferAttribute extends BufferAttribute {
constructor(array, itemSize, normalized) { super(new Uint32Array(array), itemSize, normalized); }
}
class Float32BufferAttribute extends BufferAttribute {
constructor(array, itemSize, normalized) { super(new Float32Array(array), itemSize, normalized); }
}
class InstancedBufferAttribute extends BufferAttribute {
constructor(array, itemSize, normalized, meshPerAttribute = 1) {
super(array, itemSize, normalized);
this.meshPerAttribute = meshPerAttribute;
}
}
InstancedBufferAttribute.prototype.isInstancedBufferAttribute = true;
let _geoId = 0;
const _gM = new Matrix4(), _gN = new Matrix3(), _gBox = new Box3(), _gV = new Vector3();
class BufferGeometry extends EventDispatcher {
constructor() {
super();
this.id = _geoId++;
this.type = 'BufferGeometry';
this.index = null;
this.attributes = {};
this.boundingBox = null;
this.boundingSphere = null;
this.drawRange = { start: 0, count: Infinity };
this.userData = {};
}
getIndex() { return this.index; }
setIndex(idx) {
this.index = Array.isArray(idx) ? new (needsUint32(idx) ? Uint32BufferAttribute : Uint16BufferAttribute)(idx, 1) : idx;
return this;
}
getAttribute(name) { return this.attributes[name]; }
setAttribute(name, attr) { this.attributes[name] = attr; return this; }
deleteAttribute(name) { delete this.attributes[name]; return this; }
hasAttribute(name) { return this.attributes[name] !== undefined; }
setDrawRange(start, count) { this.drawRange.start = start; this.drawRange.count = count; }
applyMatrix4(m) {
const pos = this.attributes.position;
if (pos) { pos.applyMatrix4(m); pos.needsUpdate = true; }
const nrm = this.attributes.normal;
if (nrm) { _gN.getNormalMatrix(m); nrm.applyNormalMatrix(_gN); nrm.needsUpdate = true; }
if (this.boundingBox !== null) this.computeBoundingBox();
if (this.boundingSphere !== null) this.computeBoundingSphere();
return this;
}
rotateX(a) { _gM.makeRotationX(a); return this.applyMatrix4(_gM); }
rotateY(a) { _gM.makeRotationY(a); return this.applyMatrix4(_gM); }
rotateZ(a) { _gM.makeRotationZ(a); return this.applyMatrix4(_gM); }
translate(x, y, z) { _gM.makeTranslation(x, y, z); return this.applyMatrix4(_gM); }
scale(x, y, z) { _gM.makeScale(x, y, z); return this.applyMatrix4(_gM); }
computeBoundingBox() {
if (this.boundingBox === null) this.boundingBox = new Box3();
const pos = this.attributes.position;
if (pos) this.boundingBox.setFromBufferAttribute(pos);
else this.boundingBox.makeEmpty();
}
computeBoundingSphere() {
if (this.boundingSphere === null) this.boundingSphere = new Sphere();
const pos = this.attributes.position;
if (!pos) return;
const center = this.boundingSphere.center;
_gBox.setFromBufferAttribute(pos).getCenter(center);
let maxR2 = 0;
for (let i = 0, l = pos.count; i < l; i++) {
_gV.fromBufferAttribute(pos, i);
maxR2 = Math.max(maxR2, center.distanceToSquared(_gV));
}
this.boundingSphere.radius = Math.sqrt(maxR2);
}
dispose() { this.dispatchEvent({ type: 'dispose' }); }
}
BufferGeometry.prototype.isBufferGeometry = true;
class InstancedBufferGeometry extends BufferGeometry {
constructor() { super(); this.type = 'InstancedBufferGeometry'; this.instanceCount = Infinity; }
}
InstancedBufferGeometry.prototype.isInstancedBufferGeometry = true;
class PlaneGeometry extends BufferGeometry {
constructor(width = 1, height = 1, widthSegments = 1, heightSegments = 1) {
super();
this.type = 'PlaneGeometry';
const wHalf = width * 0.5, hHalf = height * 0.5;
const gridX = Math.floor(widthSegments), gridY = Math.floor(heightSegments);
const gridX1 = gridX + 1, gridY1 = gridY + 1;
const segW = width / gridX, segH = height / gridY;
const indices = [], vertices = [], normals = [], uvs = [];
for (let iy = 0; iy < gridY1; iy++) {
const y = iy * segH - hHalf;
for (let ix = 0; ix < gridX1; ix++) {
vertices.push(ix * segW - wHalf, -y, 0);
normals.push(0, 0, 1);
uvs.push(ix / gridX, 1 - iy / gridY);
}
}
for (let iy = 0; iy < gridY; iy++) {
for (let ix = 0; ix < gridX; ix++) {
const a = ix + gridX1 * iy;
const b = ix + gridX1 * (iy + 1);
const c = (ix + 1) + gridX1 * (iy + 1);
const d = (ix + 1) + gridX1 * iy;
indices.push(a, b, d, b, c, d);
}
}
this.setIndex(indices);
this.setAttribute('position', new Float32BufferAttribute(vertices, 3));
this.setAttribute('normal', new Float32BufferAttribute(normals, 3));
this.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
}
}
let _texId = 0;
class Texture extends EventDispatcher {
constructor(image = null, mapping, wrapS = ClampToEdgeWrapping, wrapT = ClampToEdgeWrapping, magFilter = LinearFilter, minFilter = LinearMipmapLinearFilter) {
super();
this.id = _texId++;
this.image = image;
this.wrapS = wrapS; this.wrapT = wrapT;
this.magFilter = magFilter; this.minFilter = minFilter;
this.generateMipmaps = true;
this.premultiplyAlpha = false;
this.flipY = true;
this.unpackAlignment = 4;
this.version = 0;
}
set needsUpdate(v) { if (v === true) this.version++; }
dispose() { this.dispatchEvent({ type: 'dispose' }); }
}
Texture.prototype.isTexture = true;
class CanvasTexture extends Texture {
constructor(canvas, mapping, wrapS, wrapT, magFilter, minFilter) {
super(canvas, mapping, wrapS, wrapT, magFilter, minFilter);
this.needsUpdate = true;
}
}
CanvasTexture.prototype.isCanvasTexture = true;
let _matId = 0;
class Material extends EventDispatcher {
constructor() {
super();
this.id = _matId++;
this.type = 'Material';
this.blending = NormalBlending;
this.side = FrontSide;
this.vertexColors = false;
this.opacity = 1;
this.transparent = false;
this.depthTest = true;
this.depthWrite = true;
this.polygonOffset = false;
this.polygonOffsetFactor = 0;
this.polygonOffsetUnits = 0;
this.premultipliedAlpha = false;
this.visible = true;
this.userData = {};
this.version = 0;
}
set needsUpdate(v) { if (v === true) this.version++; }
setValues(vals) {
if (!vals) return;
for (const k in vals) {
const v = vals[k];
if (v === undefined) continue;
const cur = this[k];
if (cur && cur.isColor) cur.set(v);
else if (cur && cur.isVector3 && v && v.isVector3) cur.copy(v);
else this[k] = v;
}
}
dispose() { this.dispatchEvent({ type: 'dispose' }); }
}
Material.prototype.isMaterial = true;
class LineBasicMaterial extends Material {
constructor(params) {
super();
this.type = 'LineBasicMaterial';
this.color = new Color(0xffffff);
this.linewidth = 1;
this.setValues(params);
}
}
LineBasicMaterial.prototype.isLineBasicMaterial = true;
class ShaderMaterial extends Material {
constructor(params) {
super();
this.type = 'ShaderMaterial';
this.defines = {};
this.uniforms = {};
this.vertexShader = 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
this.fragmentShader = 'void main(){ gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0); }';
this.extensions = { derivatives: false };
this.glslVersion = null;
this.setValues(params);
}
}
ShaderMaterial.prototype.isShaderMaterial = true;
class Mesh extends Object3D {
constructor(geometry = new BufferGeometry(), material = new ShaderMaterial()) {
super();
this.type = 'Mesh';
this.geometry = geometry;
this.material = material;
}
}
Mesh.prototype.isMesh = true;
class LineSegments extends Object3D {
constructor(geometry = new BufferGeometry(), material = new LineBasicMaterial()) {
super();
this.type = 'LineSegments';
this.geometry = geometry;
this.material = material;
}
}
LineSegments.prototype.isLine = true;
LineSegments.prototype.isLineSegments = true;
class Points extends Object3D {
constructor(geometry = new BufferGeometry(), material = new ShaderMaterial()) {
super();
this.type = 'Points';
this.geometry = geometry;
this.material = material;
}
}
Points.prototype.isPoints = true;
let _spriteGeo = null;
function getSpriteGeo() {
if (!_spriteGeo) {
_spriteGeo = new BufferGeometry();
_spriteGeo.setIndex([0, 1, 2, 0, 2, 3]);
_spriteGeo.setAttribute('position', new Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
_spriteGeo.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
}
return _spriteGeo;
}
class Sprite extends Object3D {
constructor(material = new ShaderMaterial()) {
super();
this.type = 'Sprite';
this.geometry = getSpriteGeo();
this.material = material;
this.center = new Vector2(0.5, 0.5);
}
}
Sprite.prototype.isSprite = true;
const LINE_VS = `
#ifdef USE_COLOR
varying vec3 vColor;
#endif
void main() {
#ifdef USE_COLOR
vColor = color;
#endif
gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const LINE_FS = `
uniform vec3 diffuse;
uniform float opacity;
#ifdef USE_COLOR
varying vec3 vColor;
#endif
void main() {
#ifdef USE_COLOR
gl_FragColor = vec4(diffuse * vColor, opacity);
#else
gl_FragColor = vec4(diffuse, opacity);
#endif
}`;
function sortOpaque(a, b) {
if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
if (a.material.id !== b.material.id) return a.material.id - b.material.id;
if (a.z !== b.z) return a.z - b.z;
return a.id - b.id;
}
function sortTransparent(a, b) {
if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
if (a.z !== b.z) return b.z - a.z;
return a.id - b.id;
}
class WebGLRenderer {
constructor(params = {}) {
this.isWebGLRenderer = true;
const canvas = params.canvas || document.createElement('canvas');
this.domElement = canvas;
this.autoClear = true;
this._pixelRatio = 1;
this._width = canvas.width;
this._height = canvas.height;
this._lost = false;
this._clearColor = new Color(0x000000);
this._clearAlpha = params.alpha ? 0 : 1;
const attrs = {
alpha: !!params.alpha,
depth: params.depth !== false,
stencil: params.stencil !== false,
antialias: !!params.antialias,
premultipliedAlpha: params.premultipliedAlpha !== false,
preserveDrawingBuffer: !!params.preserveDrawingBuffer,
powerPreference: params.powerPreference || 'default',
failIfMajorPerformanceCaveat: !!params.failIfMajorPerformanceCaveat
};
const gl = canvas.getContext('webgl2', attrs) || canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs);
if (!gl) throw new Error('WebGLRenderer: unable to create WebGL context.');
this._gl = gl;
this._isWebGL2 = (typeof WebGL2RenderingContext !== 'undefined') && (gl instanceof WebGL2RenderingContext);
let prec = params.precision || 'highp';
if (prec === 'highp') {
const vp = gl.getShaderPrecisionFormat && gl.getShaderPrecisionFormat(gl.VERTEX_SHADER, gl.HIGH_FLOAT);
const fp = gl.getShaderPrecisionFormat && gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
if (!vp || !fp || vp.precision <= 0 || fp.precision <= 0) prec = 'mediump';
}
this._precision = prec;
this._maxAttribs = gl.getParameter(gl.MAX_VERTEX_ATTRIBS) || 16;
this._initGL();
this._onLost = e => { e.preventDefault(); this._lost = true; };
this._onRestored = () => { this._lost = false; this._initGL(); };
canvas.addEventListener('webglcontextlost', this._onLost, false);
canvas.addEventListener('webglcontextrestored', this._onRestored, false);
this._projScreen = new Matrix4();
this._frustum = new Frustum();
this._camPos = new Vector3();
this._tmpV = new Vector3();
this._opaque = [];
this._transparent = [];
this._pool = [];
this._poolIdx = 0;
}
_initGL() {
const gl = this._gl;
this._extDeriv = this._isWebGL2 ? null : gl.getExtension('OES_standard_derivatives');
this._extInst  = this._isWebGL2 ? null : gl.getExtension('ANGLE_instanced_arrays');
this._extVAO   = this._isWebGL2 ? null : gl.getExtension('OES_vertex_array_object');
if (!this._isWebGL2) gl.getExtension('OES_element_index_uint');
this._programs = new Map();
this._progId = 0;
this._buffers = new WeakMap();
this._vaos = new Map();
this._textures = new WeakMap();
const dTex = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, dTex);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
gl.bindTexture(gl.TEXTURE_2D, null);
this._dummyTex = dTex;
this._curProg = null;
this._curVAO = null;
this._curBlend = -1;
this._curDepthTest = null;
this._curDepthWrite = null;
this._curPolyOff = null;
this._curPolyF = 0;
this._curPolyU = 0;
this._curSide = -1;
this._curClearR = -1; this._curClearG = -1; this._curClearB = -1; this._curClearA = -1;
this._enabledAttribs = new Uint8Array(this._maxAttribs);
this._boundTex = [];
gl.enable(gl.DEPTH_TEST);
gl.depthFunc(gl.LEQUAL);
gl.enable(gl.CULL_FACE);
gl.cullFace(gl.BACK);
gl.frontFace(gl.CCW);
gl.clearDepth(1);
gl.clearStencil(0);
}
getContext() { return this._gl; }
getPixelRatio() { return this._pixelRatio; }
setPixelRatio(v) {
if (v === undefined) return;
this._pixelRatio = v;
this.setSize(this._width, this._height, false);
}
setSize(w, h, updateStyle) {
this._width = w; this._height = h;
const cw = Math.max(1, Math.floor(w * this._pixelRatio));
const ch = Math.max(1, Math.floor(h * this._pixelRatio));
this.domElement.width = cw;
this.domElement.height = ch;
if (updateStyle !== false) {
this.domElement.style.width = w + 'px';
this.domElement.style.height = h + 'px';
}
this._gl.viewport(0, 0, cw, ch);
}
_bindVAO(vao) {
if (this._curVAO === vao) return;
if (this._isWebGL2) this._gl.bindVertexArray(vao);
else if (this._extVAO) this._extVAO.bindVertexArrayOES(vao);
this._curVAO = vao;
}
_setDepthTest(v) {
if (this._curDepthTest === v) return;
if (v) this._gl.enable(this._gl.DEPTH_TEST); else this._gl.disable(this._gl.DEPTH_TEST);
this._curDepthTest = v;
}
_setDepthWrite(v) {
if (this._curDepthWrite === v) return;
this._gl.depthMask(v);
this._curDepthWrite = v;
}
_setBlending(mode) {
if (this._curBlend === mode) return;
const gl = this._gl;
if (mode === NoBlending) {
gl.disable(gl.BLEND);
} else {
if (this._curBlend <= 0) gl.enable(gl.BLEND);
gl.blendEquation(gl.FUNC_ADD);
if (mode === AdditiveBlending) gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
else if (mode === SubtractiveBlending) gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_COLOR, gl.ZERO, gl.ONE);
else if (mode === MultiplyBlending) gl.blendFuncSeparate(gl.ZERO, gl.SRC_COLOR, gl.ZERO, gl.SRC_ALPHA);
else gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}
this._curBlend = mode;
}
_setSide(side) {
if (this._curSide === side) return;
const gl = this._gl;
if (side === DoubleSide) {
gl.disable(gl.CULL_FACE);
} else {
if (this._curSide === DoubleSide || this._curSide === -1) gl.enable(gl.CULL_FACE);
gl.frontFace(side === BackSide ? gl.CW : gl.CCW);
}
this._curSide = side;
}
_setPolygonOffset(en, f, u) {
const gl = this._gl;
if (en) {
if (!this._curPolyOff) { gl.enable(gl.POLYGON_OFFSET_FILL); this._curPolyOff = true; }
if (this._curPolyF !== f || this._curPolyU !== u) { gl.polygonOffset(f, u); this._curPolyF = f; this._curPolyU = u; }
} else if (this._curPolyOff !== false) {
gl.disable(gl.POLYGON_OFFSET_FILL);
this._curPolyOff = false;
}
}
_getProgram(mat) {
const isLine = !!mat.isLineBasicMaterial;
const vsSrc = isLine ? LINE_VS : mat.vertexShader;
const fsSrc = isLine ? LINE_FS : mat.fragmentShader;
const vc = mat.vertexColors ? 1 : 0;
const deriv = (mat.extensions && mat.extensions.derivatives) ? 1 : 0;
let defs = '';
if (mat.defines) {
for (const k in mat.defines) if (mat.defines[k] !== false) defs += `#define ${k} ${mat.defines[k]}\n`;
}
const key = `${isLine ? 'L' : 'S'}|${vc}|${deriv}|${defs}|${vsSrc}|${fsSrc}`;
let rec = this._programs.get(key);
if (rec) return rec;
const gl = this._gl, w2 = this._isWebGL2, p = this._precision;
const precHdr = `precision ${p} float;\nprecision ${p} int;\n`;
const vsHdr = (w2 ? '#version 300 es\n#define attribute in\n#define varying out\n#define texture2D texture\n' : '')
+ precHdr + defs + (vc ? '#define USE_COLOR\n' : '')
+ 'uniform mat4 modelMatrix;\nuniform mat4 modelViewMatrix;\nuniform mat4 projectionMatrix;\nuniform mat4 viewMatrix;\nuniform mat3 normalMatrix;\nuniform vec3 cameraPosition;\n'
+ 'attribute vec3 position;\nattribute vec3 normal;\nattribute vec2 uv;\n'
+ (vc ? 'attribute vec3 color;\n' : '');
const fsHdr = (w2
? '#version 300 es\n#define varying in\nlayout(location = 0) out highp vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor\n#define texture2D texture\n'
: (deriv && this._extDeriv ? '#extension GL_OES_standard_derivatives : enable\n' : ''))
+ precHdr + defs + (vc ? '#define USE_COLOR\n' : '')
+ 'uniform mat4 viewMatrix;\nuniform vec3 cameraPosition;\n';
const compile = (type, src) => {
const sh = gl.createShader(type);
gl.shaderSource(sh, src);
gl.compileShader(sh);
if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
console.error('WebGLRenderer shader error:', gl.getShaderInfoLog(sh));
}
return sh;
};
const vs = compile(gl.VERTEX_SHADER, vsHdr + vsSrc);
const fs = compile(gl.FRAGMENT_SHADER, fsHdr + fsSrc);
const prog = gl.createProgram();
gl.attachShader(prog, vs);
gl.attachShader(prog, fs);
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
console.error('WebGLRenderer link error:', gl.getProgramInfoLog(prog));
}
gl.deleteShader(vs);
gl.deleteShader(fs);
const attrs = [];
const nA = gl.getProgramParameter(prog, gl.ACTIVE_ATTRIBUTES);
for (let i = 0; i < nA; i++) {
const info = gl.getActiveAttrib(prog, i);
const loc = gl.getAttribLocation(prog, info.name);
if (loc >= 0) attrs.push({ name: info.name, loc });
}
const builtins = {}, uniforms = [];
const nU = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
for (let i = 0; i < nU; i++) {
const info = gl.getActiveUniform(prog, i);
const name = info.name.replace(/\[0\]$/, '');
const loc = gl.getUniformLocation(prog, info.name);
if (!loc) continue;
if (name === 'projectionMatrix' || name === 'viewMatrix' || name === 'modelMatrix' ||
name === 'modelViewMatrix' || name === 'normalMatrix' || name === 'cameraPosition') {
builtins[name] = loc;
} else {
uniforms.push({ name, type: info.type, loc, c0: NaN, c1: NaN, c2: NaN, c3: NaN });
}
}
rec = { id: this._progId++, prog, attrs, builtins, uniforms };
this._programs.set(key, rec);
return rec;
}
_uploadBuffer(attr, target) {
const gl = this._gl;
let rec = this._buffers.get(attr);
if (!rec) {
const arr = attr.array;
const buf = gl.createBuffer();
let type = gl.FLOAT;
if (arr instanceof Uint16Array) type = gl.UNSIGNED_SHORT;
else if (arr instanceof Uint32Array) type = gl.UNSIGNED_INT;
else if (arr instanceof Int16Array) type = gl.SHORT;
else if (arr instanceof Uint8Array) type = gl.UNSIGNED_BYTE;
else if (arr instanceof Int8Array) type = gl.BYTE;
else if (arr instanceof Int32Array) type = gl.INT;
gl.bindBuffer(target, buf);
gl.bufferData(target, arr, attr.usage);
rec = { buf, type, bpe: arr.BYTES_PER_ELEMENT, version: attr.version };
this._buffers.set(attr, rec);
attr.updateRange.count = -1;
} else if (rec.version !== attr.version) {
const arr = attr.array, ur = attr.updateRange;
gl.bindBuffer(target, rec.buf);
if (ur.count > 0 && ur.offset + ur.count <= arr.length) {
if (this._isWebGL2) gl.bufferSubData(target, ur.offset * rec.bpe, arr, ur.offset, ur.count);
else gl.bufferSubData(target, ur.offset * rec.bpe, arr.subarray(ur.offset, ur.offset + ur.count));
} else {
gl.bufferSubData(target, 0, arr);
}
ur.count = -1;
rec.version = attr.version;
}
return rec;
}
_bindGeometry(geo, progRec) {
const gl = this._gl;
const attrs = progRec.attrs;
for (let i = 0; i < attrs.length; i++) {
const attr = geo.attributes[attrs[i].name];
if (attr) this._uploadBuffer(attr, gl.ARRAY_BUFFER);
}
let idxRec = null;
if (geo.index) {
idxRec = this._buffers.get(geo.index);
if (!idxRec || idxRec.version !== geo.index.version) {
this._bindVAO(null);
idxRec = this._uploadBuffer(geo.index, gl.ELEMENT_ARRAY_BUFFER);
}
}
const hasVAO = this._isWebGL2 || !!this._extVAO;
if (hasVAO) {
const key = `${geo.id}_${progRec.id}`;
let vao = this._vaos.get(key);
if (vao) {
this._bindVAO(vao);
return idxRec;
}
vao = this._isWebGL2 ? gl.createVertexArray() : this._extVAO.createVertexArrayOES();
this._bindVAO(vao);
for (let i = 0; i < attrs.length; i++) {
const { name, loc } = attrs[i];
const attr = geo.attributes[name];
if (!attr) continue;
const bRec = this._buffers.get(attr);
gl.bindBuffer(gl.ARRAY_BUFFER, bRec.buf);
gl.enableVertexAttribArray(loc);
gl.vertexAttribPointer(loc, attr.itemSize, bRec.type, attr.normalized, 0, 0);
const div = attr.isInstancedBufferAttribute ? (attr.meshPerAttribute || 1) : 0;
if (this._isWebGL2) gl.vertexAttribDivisor(loc, div);
else if (this._extInst) this._extInst.vertexAttribDivisorANGLE(loc, div);
}
if (idxRec) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxRec.buf);
this._vaos.set(key, vao);
if (!geo._vaoBound) {
geo._vaoBound = true;
geo.addEventListener('dispose', () => {
const pfx = geo.id + '_';
for (const [k, v] of this._vaos) {
if (k.startsWith(pfx)) {
if (this._curVAO === v) this._bindVAO(null);
if (this._isWebGL2) gl.deleteVertexArray(v);
else if (this._extVAO) this._extVAO.deleteVertexArrayOES(v);
this._vaos.delete(k);
}
}
if (geo.index) { const r = this._buffers.get(geo.index); if (r) { gl.deleteBuffer(r.buf); this._buffers.delete(geo.index); } }
for (const k in geo.attributes) { const a = geo.attributes[k]; const r = this._buffers.get(a); if (r) { gl.deleteBuffer(r.buf); this._buffers.delete(a); } }
});
}
return idxRec;
}
const used = new Uint8Array(this._maxAttribs);
for (let i = 0; i < attrs.length; i++) {
const { name, loc } = attrs[i];
const attr = geo.attributes[name];
if (!attr) continue;
used[loc] = 1;
const bRec = this._buffers.get(attr);
gl.bindBuffer(gl.ARRAY_BUFFER, bRec.buf);
if (!this._enabledAttribs[loc]) { gl.enableVertexAttribArray(loc); this._enabledAttribs[loc] = 1; }
gl.vertexAttribPointer(loc, attr.itemSize, bRec.type, attr.normalized, 0, 0);
const div = attr.isInstancedBufferAttribute ? (attr.meshPerAttribute || 1) : 0;
if (this._extInst) this._extInst.vertexAttribDivisorANGLE(loc, div);
}
for (let i = 0; i < this._maxAttribs; i++) {
if (this._enabledAttribs[i] && !used[i]) { gl.disableVertexAttribArray(i); this._enabledAttribs[i] = 0; }
}
if (idxRec) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxRec.buf);
return idxRec;
}
_bindTexture2D(tex, unit) {
const gl = this._gl;
if (!tex || !tex.image) {
if (this._boundTex[unit] !== this._dummyTex) {
gl.activeTexture(gl.TEXTURE0 + unit);
gl.bindTexture(gl.TEXTURE_2D, this._dummyTex);
this._boundTex[unit] = this._dummyTex;
}
return;
}
let rec = this._textures.get(tex);
const needsUpload = !rec || rec.version !== tex.version;
if (!rec) {
const t = gl.createTexture();
rec = { tex: t, version: -1 };
this._textures.set(tex, rec);
tex.addEventListener('dispose', () => {
const r = this._textures.get(tex);
if (r) {
gl.deleteTexture(r.tex);
this._textures.delete(tex);
for (let i = 0; i < this._boundTex.length; i++) if (this._boundTex[i] === r.tex) this._boundTex[i] = null;
}
});
}
if (needsUpload || this._boundTex[unit] !== rec.tex) {
gl.activeTexture(gl.TEXTURE0 + unit);
gl.bindTexture(gl.TEXTURE_2D, rec.tex);
this._boundTex[unit] = rec.tex;
}
if (needsUpload) {
const img = tex.image;
const pot = this._isWebGL2 || (isPow2(img.width) && isPow2(img.height));
const wrapMap = w => w === RepeatWrapping ? gl.REPEAT : w === MirroredRepeatWrapping ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
const filtMap = f => f === NearestFilter ? gl.NEAREST : f === LinearMipmapLinearFilter ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR;
gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, tex.flipY ? 1 : 0);
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, tex.premultiplyAlpha ? 1 : 0);
gl.pixelStorei(gl.UNPACK_ALIGNMENT, tex.unpackAlignment);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, pot ? wrapMap(tex.wrapS) : gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, pot ? wrapMap(tex.wrapT) : gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, tex.magFilter === NearestFilter ? gl.NEAREST : gl.LINEAR);
const wantMip = tex.generateMipmaps && pot && tex.minFilter !== NearestFilter && tex.minFilter !== LinearFilter;
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, wantMip ? filtMap(tex.minFilter) : (tex.minFilter === NearestFilter ? gl.NEAREST : gl.LINEAR));
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
if (wantMip) gl.generateMipmap(gl.TEXTURE_2D);
rec.version = tex.version;
}
}
_uploadUniforms(progRec, mat, obj, camera) {
const gl = this._gl, bi = progRec.builtins;
if (bi.projectionMatrix) gl.uniformMatrix4fv(bi.projectionMatrix, false, camera.projectionMatrix.elements);
if (bi.viewMatrix)       gl.uniformMatrix4fv(bi.viewMatrix, false, camera.matrixWorldInverse.elements);
if (bi.modelMatrix)      gl.uniformMatrix4fv(bi.modelMatrix, false, obj.matrixWorld.elements);
if (bi.modelViewMatrix)  gl.uniformMatrix4fv(bi.modelViewMatrix, false, obj.modelViewMatrix.elements);
if (bi.normalMatrix) {
obj.normalMatrix.getNormalMatrix(obj.modelViewMatrix);
gl.uniformMatrix3fv(bi.normalMatrix, false, obj.normalMatrix.elements);
}
if (bi.cameraPosition) gl.uniform3f(bi.cameraPosition, this._camPos.x, this._camPos.y, this._camPos.z);
const uList = progRec.uniforms;
let texUnit = 0;
const matU = mat.uniforms;
for (let i = 0; i < uList.length; i++) {
const u = uList[i];
let val;
if (mat.isLineBasicMaterial) {
val = u.name === 'diffuse' ? mat.color : u.name === 'opacity' ? mat.opacity : undefined;
} else {
const entry = matU && matU[u.name];
if (!entry) continue;
val = entry.value;
}
if (val === undefined) continue;
switch (u.type) {
case gl.FLOAT:
if (u.c0 !== val) { gl.uniform1f(u.loc, val); u.c0 = val; }
break;
case gl.FLOAT_VEC2: {
const x = val.x !== undefined ? val.x : val[0];
const y = val.y !== undefined ? val.y : val[1];
if (u.c0 !== x || u.c1 !== y) { gl.uniform2f(u.loc, x, y); u.c0 = x; u.c1 = y; }
break;
}
case gl.FLOAT_VEC3: {
let x, y, z;
if (val.isColor) { x = val.r; y = val.g; z = val.b; }
else if (val.x !== undefined) { x = val.x; y = val.y; z = val.z; }
else { x = val[0]; y = val[1]; z = val[2]; }
if (u.c0 !== x || u.c1 !== y || u.c2 !== z) { gl.uniform3f(u.loc, x, y, z); u.c0 = x; u.c1 = y; u.c2 = z; }
break;
}
case gl.FLOAT_VEC4: {
const x = val.x !== undefined ? val.x : val[0];
const y = val.y !== undefined ? val.y : val[1];
const z = val.z !== undefined ? val.z : val[2];
const w = val.w !== undefined ? val.w : val[3];
if (u.c0 !== x || u.c1 !== y || u.c2 !== z || u.c3 !== w) {
gl.uniform4f(u.loc, x, y, z, w); u.c0 = x; u.c1 = y; u.c2 = z; u.c3 = w;
}
break;
}
case gl.SAMPLER_2D: {
const unit = texUnit++;
if (u.c0 !== unit) { gl.uniform1i(u.loc, unit); u.c0 = unit; }
this._bindTexture2D(val, unit);
break;
}
case gl.INT:
case gl.BOOL: {
const iv = val | 0;
if (u.c0 !== iv) { gl.uniform1i(u.loc, iv); u.c0 = iv; }
break;
}
case gl.FLOAT_MAT3:
gl.uniformMatrix3fv(u.loc, false, val.elements || val);
break;
case gl.FLOAT_MAT4:
gl.uniformMatrix4fv(u.loc, false, val.elements || val);
break;
}
}
}
_collect(obj) {
if (!obj.visible) return;
if (obj.isMesh || obj.isLine || obj.isPoints || obj.isSprite) {
const mat = obj.material;
if (mat && mat.visible) {
let vis = true;
if (obj.frustumCulled) {
vis = obj.isSprite ? this._frustum.intersectsSprite(obj) : this._frustum.intersectsObject(obj);
}
if (vis) {
const z = this._tmpV.setFromMatrixPosition(obj.matrixWorld).applyMatrix4(this._projScreen).z;
let item = this._pool[this._poolIdx];
if (!item) { item = {}; this._pool[this._poolIdx] = item; }
this._poolIdx++;
item.id = obj.id; item.obj = obj; item.geo = obj.geometry; item.material = mat;
item.renderOrder = obj.renderOrder; item.z = z;
(mat.transparent ? this._transparent : this._opaque).push(item);
}
}
}
const ch = obj.children;
for (let i = 0, l = ch.length; i < l; i++) this._collect(ch[i]);
}
_renderList(list, camera) {
const gl = this._gl;
for (let i = 0, l = list.length; i < l; i++) {
const item = list[i];
const obj = item.obj, geo = item.geo, mat = item.material;
if (geo.isInstancedBufferGeometry) {
if (geo.instanceCount <= 0) continue;
} else if (geo.drawRange.count <= 0) {
continue;
}
obj.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, obj.matrixWorld);
const progRec = this._getProgram(mat);
if (this._curProg !== progRec.prog) {
gl.useProgram(progRec.prog);
this._curProg = progRec.prog;
}
this._setSide(mat.side);
this._setBlending(mat.blending === NormalBlending && !mat.transparent ? NoBlending : mat.blending);
this._setDepthTest(mat.depthTest);
this._setDepthWrite(mat.depthWrite);
this._setPolygonOffset(mat.polygonOffset, mat.polygonOffsetFactor, mat.polygonOffsetUnits);
this._uploadUniforms(progRec, mat, obj, camera);
const idxRec = this._bindGeometry(geo, progRec);
const mode = obj.isPoints ? gl.POINTS : obj.isLineSegments ? gl.LINES : gl.TRIANGLES;
const pos = geo.attributes.position;
const total = idxRec ? geo.index.count : (pos ? pos.count : 0);
const start = Math.max(0, geo.drawRange.start);
const count = Math.min(total - start, geo.drawRange.count);
if (count <= 0) continue;
if (geo.isInstancedBufferGeometry) {
const instCnt = geo.instanceCount;
if (idxRec) {
if (this._isWebGL2) gl.drawElementsInstanced(mode, count, idxRec.type, start * idxRec.bpe, instCnt);
else if (this._extInst) this._extInst.drawElementsInstancedANGLE(mode, count, idxRec.type, start * idxRec.bpe, instCnt);
} else {
if (this._isWebGL2) gl.drawArraysInstanced(mode, start, count, instCnt);
else if (this._extInst) this._extInst.drawArraysInstancedANGLE(mode, start, count, instCnt);
}
} else if (idxRec) {
gl.drawElements(mode, count, idxRec.type, start * idxRec.bpe);
} else {
gl.drawArrays(mode, start, count);
}
}
}
render(scene, camera) {
if (this._lost) return;
const gl = this._gl;
scene.updateMatrixWorld();
if (camera.parent === null) camera.updateMatrixWorld();
this._projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
this._frustum.setFromProjectionMatrix(this._projScreen);
this._camPos.setFromMatrixPosition(camera.matrixWorld);
this._opaque.length = 0;
this._transparent.length = 0;
this._poolIdx = 0;
this._collect(scene);
if (this._opaque.length > 1) this._opaque.sort(sortOpaque);
if (this._transparent.length > 1) this._transparent.sort(sortTransparent);
const bg = scene.background;
if (bg && bg.isColor) {
if (this._curClearR !== bg.r || this._curClearG !== bg.g || this._curClearB !== bg.b || this._curClearA !== 1) {
gl.clearColor(bg.r, bg.g, bg.b, 1);
this._curClearR = bg.r; this._curClearG = bg.g; this._curClearB = bg.b; this._curClearA = 1;
}
} else {
const c = this._clearColor, a = this._clearAlpha;
if (this._curClearR !== c.r || this._curClearG !== c.g || this._curClearB !== c.b || this._curClearA !== a) {
gl.clearColor(c.r, c.g, c.b, a);
this._curClearR = c.r; this._curClearG = c.g; this._curClearB = c.b; this._curClearA = a;
}
}
if (this.autoClear) {
this._setDepthWrite(true);
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
}
if (this._opaque.length) this._renderList(this._opaque, camera);
if (this._transparent.length) this._renderList(this._transparent, camera);
}
dispose() {
this.domElement.removeEventListener('webglcontextlost', this._onLost, false);
this.domElement.removeEventListener('webglcontextrestored', this._onRestored, false);
const gl = this._gl;
for (const rec of this._programs.values()) gl.deleteProgram(rec.prog);
this._programs.clear();
for (const vao of this._vaos.values()) {
if (this._isWebGL2) gl.deleteVertexArray(vao);
else if (this._extVAO) this._extVAO.deleteVertexArrayOES(vao);
}
this._vaos.clear();
if (this._dummyTex) gl.deleteTexture(this._dummyTex);
}
}
Object.assign(exports, {
REVISION,
NoBlending, NormalBlending, AdditiveBlending, SubtractiveBlending, MultiplyBlending,
FrontSide, BackSide, DoubleSide,
RepeatWrapping, ClampToEdgeWrapping, MirroredRepeatWrapping,
NearestFilter, LinearFilter, LinearMipmapLinearFilter,
StaticDrawUsage, DynamicDrawUsage, StreamDrawUsage,
EventDispatcher,
Vector2, Vector3, Vector4, Quaternion, Euler, Matrix3, Matrix4, Color,
Box3, Sphere, Plane, Frustum,
Object3D, Group, Scene, Camera, PerspectiveCamera,
BufferAttribute, Uint16BufferAttribute, Uint32BufferAttribute, Float32BufferAttribute, InstancedBufferAttribute,
BufferGeometry, InstancedBufferGeometry, PlaneGeometry,
Texture, CanvasTexture,
Material, LineBasicMaterial, ShaderMaterial,
Mesh, LineSegments, Points, Sprite,
WebGLRenderer
});
}));
