export const nibiruPlanetShader = /* glsl */ `
  float planetHash(vec3 point) {
    point = fract(point * 0.3183099 + vec3(0.11, 0.19, 0.23));
    return fract(17.0 * dot(point, point.yzx + 0.47));
  }

  float planetNoise(vec3 point) {
    vec3 cell = floor(point);
    vec3 weight = fract(point);
    weight = weight * weight * (3.0 - 2.0 * weight);
    float nearRow = mix(planetHash(cell), planetHash(cell + vec3(1, 0, 0)), weight.x);
    float nearTop = mix(planetHash(cell + vec3(0, 1, 0)), planetHash(cell + vec3(1, 1, 0)), weight.x);
    float farRow = mix(planetHash(cell + vec3(0, 0, 1)), planetHash(cell + vec3(1, 0, 1)), weight.x);
    float farTop = mix(planetHash(cell + vec3(0, 1, 1)), planetHash(cell + vec3(1, 1, 1)), weight.x);
    return mix(mix(nearRow, nearTop, weight.y), mix(farRow, farTop, weight.y), weight.z);
  }

  vec3 paintNibiruPlanet(vec3 skyColor, vec3 skyPoint) {
    const vec3 planetCenter = vec3(51.0, 37.0, -83.0);
    const float planetRadius = 27.0;
    vec3 sightLine = skyPoint - cameraPosition;
    vec3 toPlanet = planetCenter - cameraPosition;
    float projection = dot(toPlanet, sightLine);
    if (projection <= 0.0) return skyColor;
    float projectedLength = projection / dot(sightLine, sightLine);
    float radiusSquared = planetRadius * planetRadius;
    float distanceSquared = (dot(toPlanet, toPlanet) - projection * projectedLength) / radiusSquared;
    if (distanceSquared >= 1.26 * 1.26) return skyColor;

    float distanceFromCenter = sqrt(max(0.0, distanceSquared));
    float halo = 1.0 - smoothstep(0.99, 1.25, distanceFromCenter);
    vec3 atmosphere = skyColor + vec3(0.24, 0.10, 0.33) * halo * halo;
    if (distanceFromCenter >= 1.004) return atmosphere;

    vec3 ray = normalize(sightLine);
    vec3 offset = (sightLine * projectedLength - toPlanet) / planetRadius;
    vec3 normal = normalize(offset - ray * sqrt(max(0.0, 1.0 - distanceSquared)));
    const vec3 cloudAxis = vec3(-0.23, 0.91, 0.34);
    float weather = planetNoise(normal * 4.0 + vec3(3.6, 1.7, 5.4));
    float turbulence = planetNoise(normal * 12.0 + weather * 1.8);
    float latitude = dot(normal, cloudAxis);
    float bands = 0.5 + 0.5 * sin(latitude * 21.0 + 5.6 * weather + 2.1 * turbulence);
    float clouds = smoothstep(0.2, 0.81, bands * 0.39 + weather * 0.33 + turbulence * 0.28);
    vec3 amethyst = vec3(0.29, 0.10, 0.56);
    vec3 lavender = vec3(0.59, 0.29, 0.88);
    vec3 rose = vec3(1.00, 0.51, 0.82);
    vec3 surface = mix(amethyst, lavender, clouds);
    surface = mix(surface, rose, 0.82 * smoothstep(0.43, 0.84, clouds));
    float sun = dot(normal, normalize(vec3(-0.49, 0.67, 0.56)));
    surface *= 0.34 + 0.67 * smoothstep(-0.46, 0.86, sun);
    float rim = pow(1.0 - max(0.0, dot(normal, -ray)), 3.6);
    surface += vec3(0.62, 0.32, 0.91) * rim * (0.28 + 0.30 * smoothstep(-0.2, 0.6, sun));
    return mix(surface, atmosphere, smoothstep(0.996, 1.004, distanceFromCenter));
  }
`;
