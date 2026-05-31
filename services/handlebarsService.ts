import Handlebars from 'handlebars';
import { HbsFile, RenderResult } from '../types';

/**
 * Scans a template string for partial references.
 */
const scanForPartials = (source: string): string[] => {
  const partialRegex = /{{>\s*(?:'([^']+)'|"([^"]+)"|([\w\-\/\.]+))/g;
  const matches = new Set<string>();
  let match;
  while ((match = partialRegex.exec(source)) !== null) {
    const name = match[1] || match[2] || match[3];
    if (name) {
      matches.add(name.trim());
    }
  }
  return Array.from(matches);
};

const getPartialName = (fileName: string): string => {
  return fileName.replace(/\.hbs$/, '').replace(/\.handlebars$/, '');
};

// --- STYLES (COMPACT LAYOUT) ---

const MISSING_PARTIAL_STYLE = `
  border: 1px dashed #f59e0b; 
  background: #fffbeb; 
  color: #b45309; 
  padding: 1px 4px; 
  margin: 2px 0; 
  font-family: monospace; 
  font-size: 10px;
  border-radius: 2px;
  display: block;
  line-height: 1.2;
`;

const LOGIC_MISSING_STYLE = `
  background-color: rgba(254, 242, 242, 0.4);
  border-bottom: 1px dotted #ef4444;
  color: inherit;
  margin: 0;
  display: inline;
  position: relative;
  text-decoration: none;
  line-height: inherit;
`;

const VARIABLE_TAG_STYLE = `
  font-family: monospace;
  font-size: 8px;
  background: #fff;
  color: #dc2626;
  border: 1px solid #ef4444;
  border-radius: 2px;
  padding: 0 2px;
  margin-right: 2px;
  vertical-align: 1px;
  display: inline-block;
  white-space: nowrap;
  opacity: 0.9;
  font-weight: bold;
  line-height: 1.1;
`;

const BLOCK_CONTAINER_STYLE = `
  border: 1px dashed #6366f1; 
  background: rgba(238, 242, 255, 0.5); 
  padding: 2px; 
  margin: 2px 0;
  font-size: inherit;
`;

const BLOCK_LABEL_STYLE = `
  font-size: 9px; 
  color: #4338ca; 
  font-weight: bold; 
  line-height: 1;
  margin-bottom: 1px;
  font-family: monospace;
`;

const WITH_CONTAINER_STYLE = `
  border: 1px dotted #8b5cf6; 
  padding: 2px; 
  margin: 1px 0;
`;

// --- PROXY LOGIC ---

const MISSING_FLAG = Symbol('__IS_MISSING__');
const MISSING_PATH = Symbol('__MISSING_PATH__');

interface MissingValue {
  [MISSING_FLAG]: boolean;
  [MISSING_PATH]: string;
  toString: () => string;
}

/**
 * Creates a proxy that returns a "MissingValue" function for undefined keys.
 * We use a function instead of an object so that if Handlebars tries to call it
 * (thinking it's a helper because it was found in the context), it won't crash.
 */
const createFuzzyDataProxy = (data: any, currentPath = ''): any => {
  // Allow functions to be proxied too, as our MissingValues are functions
  const target = (
    (typeof data === 'object' && data !== null) || 
    typeof data === 'function'
  ) ? data : {};

  return new Proxy(target, {
    get(target, prop, receiver) {
      // 1. Pass through special symbols and methods
      if (
        typeof prop === 'symbol' || 
        prop === 'constructor' || 
        prop === 'toString' || 
        prop === 'valueOf' || 
        prop === 'toJSON' || 
        prop === 'then' ||
        prop === 'toHTML' ||
        prop === 'length' ||
        prop === 'nodeType'
      ) {
        if (prop === MISSING_FLAG) return Reflect.get(target, prop, receiver);
        if (prop === MISSING_PATH) return Reflect.get(target, prop, receiver);
        return Reflect.get(target, prop, receiver);
      }

      // 2. If property exists, return it (recurse if object/function)
      if (Reflect.has(target, prop)) {
        const val = Reflect.get(target, prop, receiver);
        if (
          (typeof val === 'object' && val !== null) || 
          typeof val === 'function'
        ) {
          return createFuzzyDataProxy(val, currentPath ? `${currentPath}.${String(prop)}` : String(prop));
        }
        return val;
      }

      // 3. Property is missing: Return Magic Function
      const newPath = currentPath ? `${currentPath}.${String(prop)}` : String(prop);
      
      const missingFn = function(this: any, ...args: any[]) {
        return `{{${newPath}}}`;
      };

      Object.assign(missingFn, {
        [MISSING_FLAG]: true,
        [MISSING_PATH]: newPath,
        toString: () => `{{${newPath}}}`
      });

      return createFuzzyDataProxy(missingFn, newPath);
    },

    has(target, prop) {
      if (typeof prop === 'symbol') return Reflect.has(target, prop);
      return true; 
    },

    ownKeys(target) {
      return Reflect.ownKeys(target);
    },
    
    getOwnPropertyDescriptor(target, prop) {
      return {
        configurable: true,
        enumerable: true,
        value: this.get(target, prop, null)
      };
    }
  });
};

const isMissingValue = (val: any): boolean => {
  return val && val[MISSING_FLAG] === true;
};

// --- RENDER LOGIC ---

export const compileAndRender = (
  targetFile: HbsFile,
  allFiles: HbsFile[],
  jsonData: any
): RenderResult => {
  const hb = Handlebars.create();
  
  const registeredPartials = new Set<string>();
  const missingPartials: string[] = [];

  // 1. Register Partials
  allFiles.forEach(file => {
    const pName = getPartialName(file.name);
    hb.registerPartial(pName, file.content);
    registeredPartials.add(pName);
  });

  // 2. Partial Fallbacks
  const detectedPartials = scanForPartials(targetFile.content);
  detectedPartials.forEach(pName => {
    if (!registeredPartials.has(pName)) {
      const fuzzyMatch = allFiles.find(f => {
         const fName = getPartialName(f.name);
         return fName.startsWith(pName + '_') || fName.startsWith(pName + '.');
      });

      if (fuzzyMatch) {
        hb.registerPartial(pName, fuzzyMatch.content);
        registeredPartials.add(pName);
      } else {
        missingPartials.push(pName);
        hb.registerPartial(pName, `
          <div style="${MISSING_PARTIAL_STYLE}">
            ⚠️ Missing Partial: <strong>${pName}</strong>
          </div>
        `);
      }
    }
  });

  // 3. Register Utility Helpers (Comparison & Assignment)
  
  // Implements {{let "key" "val"}}, {{#let "key" "val"}}, and {{#let "key"}}block{{/let}}
  // Stores variables in options.data so they can be accessed via {{@key}}
  const assignHelper = function(this: any, ...args: any[]) {
    const options = args.pop();
    const data = options.data = (options.data || {});
    
    if (args.length >= 2) {
      // {{let "key" "value"}}
      data[args[0]] = args[1];
    } else if (args.length === 1) {
      // {{#let "key"}} ... {{/let}}
      if (options.fn) {
        data[args[0]] = options.fn(this);
      }
    }
    
    // If it's a block helper, render the content (usually empty or whitespace if used for assignment)
    if (options.fn) return options.fn(this);
    return '';
  };
  
  hb.registerHelper('let', assignHelper);
  hb.registerHelper('assign', assignHelper);
  hb.registerHelper('var', assignHelper);

  // Comparison Helpers
  hb.registerHelper('eq', (a, b) => a == b);
  hb.registerHelper('ne', (a, b) => a != b);
  hb.registerHelper('lt', (a, b) => a < b);
  hb.registerHelper('gt', (a, b) => a > b);
  hb.registerHelper('lte', (a, b) => a <= b);
  hb.registerHelper('gte', (a, b) => a >= b);
  hb.registerHelper('and', (a, b) => a && b);
  hb.registerHelper('or', (a, b) => a || b);
  hb.registerHelper('not', (a) => !a);

  // 4. Helper Missing Handler
  hb.registerHelper('helperMissing', function(...args) {
    const options = args[args.length - 1];
    const helperName = options?.name || 'unknown';
    return new Handlebars.SafeString(`
      <span style="color:#b91c1c; background:#fee2e2; border:1px solid #f87171; padding:0 2px; border-radius:2px; font-size: 0.7em; vertical-align: middle;">
        Missing: ${helperName}
      </span>
    `);
  });

  hb.registerHelper('blockHelperMissing', function(context, options) {
    const helperName = options.name;
    let content = '';
    try { if (options.fn) content = options.fn(this); } catch(e) {}
    
    return new Handlebars.SafeString(`
      <div style="border:1px dashed #ef4444; padding:2px; margin: 2px 0;">
         <div style="color:#b91c1c; font-size:9px; font-weight:bold;">Block: ${helperName}</div>
         ${content}
      </div>
    `);
  });

  // 5. Override Logic Helpers to use Proxy Data

  // IF Helper
  hb.registerHelper('if', function(conditional, options) {
    if (isMissingValue(conditional)) {
      const varName = conditional[MISSING_PATH];
      let output = '';
      
      let fnContent = '';
      try { fnContent = String(options.fn(this)); } catch(e) {}
      
      if (fnContent) {
        output += `
          <span style="${LOGIC_MISSING_STYLE}">
            <span style="${VARIABLE_TAG_STYLE}">IF ${varName}</span>${fnContent}
          </span>`;
      }
      
      let invContent = '';
      try { invContent = String(options.inverse(this)); } catch(e) {}
      
      if (invContent) {
        output += `
          <span style="${LOGIC_MISSING_STYLE} border-color: #f59e0b; color: #78350f;">
            <span style="${VARIABLE_TAG_STYLE} border-color: #f59e0b; color: #92400e;">ELSE</span>${invContent}
          </span>`;
      }
      
      return new Handlebars.SafeString(output);
    }

    if (conditional) {
      return options.fn(this);
    } else {
      return options.inverse(this);
    }
  });

  // UNLESS Helper
  hb.registerHelper('unless', function(conditional, options) {
    if (isMissingValue(conditional)) {
      const varName = conditional[MISSING_PATH];
      let output = '';

      let fnContent = '';
      try { fnContent = String(options.fn(this)); } catch(e) {}

      if (fnContent) {
        output += `
          <span style="${LOGIC_MISSING_STYLE} border-color: #3b82f6; color: #1e3a8a;">
            <span style="${VARIABLE_TAG_STYLE} border-color: #3b82f6; color: #1e40af;">UNLESS ${varName}</span>${fnContent}
          </span>
        `;
      }
      
      let invContent = '';
      try { invContent = String(options.inverse(this)); } catch(e) {}

      if (invContent) {
        output += `
          <span style="${LOGIC_MISSING_STYLE} border-color: #3b82f6; color: #1e3a8a;">
            <span style="${VARIABLE_TAG_STYLE} border-color: #3b82f6; color: #1e40af;">ELSE (UNLESS)</span>${invContent}
          </span>
        `;
      }

      return new Handlebars.SafeString(output);
    }

    if (!conditional) {
      return options.fn(this);
    } else {
      return options.inverse(this);
    }
  });

  // WITH Helper
  hb.registerHelper('with', function(context, options) {
    if (isMissingValue(context)) {
      const varName = context[MISSING_PATH];
      return new Handlebars.SafeString(`
        <div style="${WITH_CONTAINER_STYLE}">
           <span style="${VARIABLE_TAG_STYLE} border-color: #8b5cf6; color: #5b21b6;">WITH ${varName}</span>
           ${options.fn(this)}
        </div>
      `);
    }

    if (context) {
      return options.fn(context);
    }
    return options.inverse(this);
  });

  // EACH Helper
  hb.registerHelper('each', function(context, options) {
    if (isMissingValue(context)) {
      const varName = context[MISSING_PATH];
      let inner = '';
      try { inner = options.fn(this); } catch(e) {}

      let elseContent = '';
      try { elseContent = options.inverse(this); } catch(e) {}
      
      let output = `
        <div style="${BLOCK_CONTAINER_STYLE}">
          <div style="${BLOCK_LABEL_STYLE}">EACH ${varName} (1 item preview)</div>
          ${inner}
        </div>
      `;

      if (elseContent) {
        output += `
        <div style="${BLOCK_CONTAINER_STYLE} border-top: none; margin-top: 0;">
          <div style="${BLOCK_LABEL_STYLE}">ELSE (EACH)</div>
          ${elseContent}
        </div>`;
      }

      return new Handlebars.SafeString(output);
    }

    let ret = "";
    if (Array.isArray(context) && context.length > 0) {
      for (let i = 0; i < context.length; i++) {
        ret = ret + options.fn(context[i]);
      }
    } else {
      ret = options.inverse(this);
    }
    return ret;
  });

  // Custom Partial Helper
  hb.registerHelper('partial', function(partialName) {
     const pStr = String(partialName);
     if (registeredPartials.has(pStr)) {
        const template = hb.compile(`{{> ${pStr}}}`);
        return new Handlebars.SafeString(template(this));
     }
     
     const fuzzyMatch = allFiles.find(f => {
         const fName = getPartialName(f.name);
         return fName.startsWith(pStr + '_') || fName.startsWith(pStr + '.');
     });
     
     if (fuzzyMatch) {
         if (!registeredPartials.has(pStr)) {
            hb.registerPartial(pStr, fuzzyMatch.content);
            registeredPartials.add(pStr);
         }
         const template = hb.compile(`{{> ${pStr}}}`);
        return new Handlebars.SafeString(template(this));
     }
     
     missingPartials.push(pStr);
     return new Handlebars.SafeString(`
        <div style="${MISSING_PARTIAL_STYLE}">
          ⚠️ Missing Partial: <strong>${pStr}</strong>
        </div>
     `);
  });

  try {
    const proxiedData = createFuzzyDataProxy(jsonData);
    const template = hb.compile(targetFile.content);
    const html = template(proxiedData);
    
    return {
      fileId: targetFile.id,
      html,
      missingPartials: Array.from(new Set(missingPartials))
    };
  } catch (err: any) {
    return {
      fileId: targetFile.id,
      html: '',
      error: err.message,
      missingPartials: Array.from(new Set(missingPartials))
    };
  }
};