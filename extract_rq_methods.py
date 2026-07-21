#!/usr/bin/env python3
"""Extract function signatures from ricequant_data_executor.py and generate METHODS dict for CLI"""
import re, json

with open('node_api/data_source/ricequant/ricequant_data_executor.py', 'r') as f:
    content = f.read()

# Extract all function definitions
pattern = r'def (get_\w+|is_\w+)\((.*?)\) -> Dict:'
matches = re.findall(pattern, content, re.DOTALL)

methods = {}
for name, params_str in matches:
    params = {}
    # Parse parameters
    for param in params_str.split(','):
        param = param.strip()
        if not param or param in ['self']:
            continue
        # Remove type hints and defaults
        param_name = param.split(':')[0].split('=')[0].strip()
        if param_name:
            params[param_name] = ''
    methods[name] = {'desc': name, 'params': params}

# Print as JS object
print(f'// Total functions: {len(methods)}')
print('const METHODS = {')
for name, info in sorted(methods.items()):
    params_js = ', '.join([f"{k}: ''" for k in info['params']])
    print(f'  {name}: {{ desc: "{name}", params: {{ {params_js} }} }},')
print('};')

# Also print test cases
print('\n# Test cases:')
for name, info in sorted(methods.items()):
    params = info['params']
    test_params = {}
    for k in params:
        if 'symbol' in k.lower() or 'code' in k.lower() or 'index' in k.lower():
            test_params[k] = '000001.XSHE'
        elif k == 'symbols':
            test_params[k] = ['000001.XSHE']
        elif 'date' in k.lower():
            if k == 'start_date':
                test_params[k] = '2024-01-02'
            elif k == 'end_date':
                test_params[k] = '2024-01-05'
            else:
                test_params[k] = '2024-01-02'
        elif 'count' in k.lower():
            test_params[k] = 5
        elif k in ['adjust', 'freq', 'period', 'table', 'option_type', 'level', 'indicator_type']:
            test_params[k] = 'default'
        elif k == 'types':
            test_params[k] = ['stock']
        elif k == 'filters':
            test_params[k] = {}
        elif k == 'factors':
            test_params[k] = ['pe_ratio']
        elif k == 'limit':
            test_params[k] = 10
    if test_params:
        print(f'  ("{name}", \'{{json.dumps(test_params, ensure_ascii=False)}}\', "test"),')
    else:
        print(f'  ("{name}", \'{{}}\', "test"),')
