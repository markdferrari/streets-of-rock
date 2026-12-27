shader_type spatial;
render_mode unshaded;
uniform vec4 paint : source_color = vec4(1.0);
uniform sampler2D palette : source_color, filter_linear_mipmap, hint_default_white;
uniform bool tint_vertices;
void fragment(){
 vec3 base = paint.rgb * texture(palette, UV).rgb;
 if(tint_vertices){base *= COLOR.rgb;}
 base = sqrt(base)*0.9+vec3(0.065,0.045,0.105);
 float key = dot(NORMAL,normalize(vec3(-0.48,0.75,0.48)));
 vec3 shade = mix(vec3(0.51,0.44,0.68),vec3(0.86,0.82,0.98),step(0.08,key));
 shade = mix(shade,vec3(1.12,1.05,0.99),step(0.62,key));
 float rim = 1.0-step(0.32,abs(dot(NORMAL,VIEW)));
 vec3 edge = mix(vec3(0.97,0.2,0.47),vec3(0.21,0.94,1.0),step(0.0,NORMAL.x));
 ALBEDO = mix(base*shade,edge,0.54*rim);
}
