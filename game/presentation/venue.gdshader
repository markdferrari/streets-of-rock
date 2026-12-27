shader_type spatial;
render_mode unshaded, cull_disabled;
varying vec3 world;
void vertex(){world=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;}
float stripe(float x,float width){return 1.0-smoothstep(width,width+0.015,abs(x));}
void fragment(){
 float room=clamp(floor((world.x+1.0)/18.0),0.0,3.0);
 float x=world.x-room*18.0;
 float z=world.z;
 vec3 left=vec3(0.02,0.76,0.95);
 vec3 right=vec3(1.0,0.05,0.37);
 if(room==1.0){left=vec3(1.0,0.47,0.06);right=vec3(0.97,0.12,0.26);}
 if(room==2.0){left=vec3(0.58,0.15,1.0);right=vec3(0.06,0.87,1.0);}
 if(room==3.0){left=vec3(1.0,0.04,0.16);right=vec3(1.0,0.56,0.12);}
 vec3 glow = mix(left,right,smoothstep(3.0,13.0,x));
 vec3 base = COLOR.rgb;
 if(world.y<0.035){
  vec2 uv=vec2(x,z);
  if(room==1.0){uv*=vec2(0.4,2.5);uv.x+=floor(uv.y)*0.35;}
  if(room==0.0){uv*=vec2(0.65,1.1);uv.x+=floor(uv.y)*0.5;}
  vec2 grid=abs(fract(uv)-0.5);
  float seam=smoothstep(0.46,0.493,max(grid.x,grid.y));
  float tile=fract(sin(dot(floor(uv),vec2(12.7,77.1)))*439.0);
  float streak=sin(z*23.0+sin(z*9.0+x*1.3))*0.034;
  float spill=pow(abs(sin(x*0.63+streak)),6.0);
  float fade=1.0-smoothstep(-4.0,4.7,z);
  vec3 stone=vec3(0.12,0.095,0.20)+glow*(0.075+tile*0.07);
  stone+=glow*(0.18*spill+0.055+streak)*fade;
  if(room==2.0){stone+=glow*tile*0.24;stone+=seam*glow*0.37;}
  stone*=1.0-seam*0.38;
  stone+=glow*(stripe(abs(z)-3.25,0.034)+0.45*stripe(abs(z)-3.43,0.013));
  if(room==0.0 || room==3.0){
   stone+=vec3(0.54,0.41,0.17)*stripe(z-3.78,0.14)*step(0.5,fract(1.55*x-z));
  }
  ALBEDO=stone*(1.0-0.62*smoothstep(3.9,6.5,z));
 }else{
  vec2 brick=vec2(x*1.35,world.y*3.7);
  brick.x+=floor(brick.y)*0.5;
  vec2 line=abs(fract(brick)-0.5);
  float mortar=step(0.46,max(line.x,line.y));
  vec3 wall=vec3(0.08,0.045,0.14)+glow*(0.10+0.16*pow(abs(sin(x*0.68)),6.0));
  if(room==3.0){wall+=left*0.22*abs(sin(x*7.0));}
  if(room==2.0){wall+=glow*0.17*step(0.85,fract(x*1.6+world.y*0.67));}
  float chroma=max(base.r,max(base.g,base.b))-min(base.r,min(base.g,base.b));
  ALBEDO=mix(wall*(1.0-0.18*mortar),base*1.18, smoothstep(0.045,0.16,chroma));
 }
}
