// C++ settings shared by the native and WebAssembly builds.
export const flags = ['-std=c++14', '-Icpp/include', '-Icpp/include/structures']

export const sources = ['CityGraph', 'Analysis', 'Simulator', 'Operations', 'CommandRunner']
  .map((name) => `cpp/src/${name}.cpp`)
