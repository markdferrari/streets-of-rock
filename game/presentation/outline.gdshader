shader_type spatial;
render_mode unshaded, cull_front;
void vertex(){
 vec3 n = normalize(MODELVIEW_NORMAL_MATRIX * NORMAL);
 POSITION = PROJECTION_MATRIX * MODELVIEW_MATRIX * vec4(VERTEX,1.0);
 POSITION.xy += n.xy * 3.6 / VIEWPORT_SIZE * POSITION.w;
 POSITION.z -= 0.0003;
}
void fragment(){ ALBEDO = vec3(0.045,0.022,0.086); }
