const removeLayersPlugin = () => {
  return {
    postcssPlugin: 'remove-layers',
    AtRule: {
      layer: (atRule) => {
        // Unwrap the layer and replace with its contents
        atRule.replaceWith(atRule.nodes);
      },
    },
  };
};
removeLayersPlugin.postcss = true;

const path = require('node:path');
const standaloneInput = path.join(__dirname, 'src/styles/index.css');
const namespace = (value) => value.replace(/--tw-/g, '--layerswap-tw-');

// Tailwind's variables and the keyframes that read them are page-wide, where they collide with a host's own Tailwind.
const namespaceTailwindVariables = {
  postcssPlugin: 'namespace-tailwind-variables',
  OnceExit(root, { result }) {
    if (path.resolve(result.opts.from ?? '') !== standaloneInput) return;
    const keyframes = new Map();
    root.walkAtRules(/keyframes$/, (rule) => {
      if (!rule.toString().includes('--tw-')) return;
      keyframes.set(rule.params, `layerswap-${rule.params}`);
      rule.params = keyframes.get(rule.params);
    });
    root.walkDecls(/^(-webkit-)?animation(-name)?$|^--animate-/, (decl) => {
      decl.value = decl.value.replace(/[\w-]+/g, (word) => keyframes.get(word) ?? word);
    });
    root.walkAtRules('property', (rule) => {
      rule.params = namespace(rule.params);
    });
    root.walkDecls((decl) => {
      decl.prop = namespace(decl.prop);
      decl.value = namespace(decl.value);
    });
  },
};

module.exports = {
  plugins: [
    require('@tailwindcss/postcss')(),
    removeLayersPlugin(),  // Call it as a function
    require('autoprefixer')(),
    require('postcss-prefixwrap')('.layerswap-styles'),
    namespaceTailwindVariables
  ]
}