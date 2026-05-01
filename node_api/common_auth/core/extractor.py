import browser_cookie3
import json
import sys
import os
import glob


def get_browser_profiles(browser_name):
    """获取指定浏览器的所有 profiles"""
    profiles = []
    
    if browser_name == 'chrome':
        # macOS Chrome 默认路径
        base_path = os.path.expanduser('~/Library/Application Support/Google/Chrome/')
        if os.path.exists(base_path):
            profiles = glob.glob(os.path.join(base_path, 'Default')) + \
                      glob.glob(os.path.join(base_path, 'Profile *'))
    elif browser_name == 'edge':
        # macOS Edge 路径
        base_path = os.path.expanduser('~/Library/Application Support/Microsoft Edge/')
        if os.path.exists(base_path):
            profiles = glob.glob(os.path.join(base_path, 'Default')) + \
                      glob.glob(os.path.join(base_path, 'Profile *'))
    elif browser_name == 'brave':
        # macOS Brave 路径
        base_path = os.path.expanduser('~/Library/Application Support/BraveSoftware/Brave-Browser/')
        if os.path.exists(base_path):
            profiles = glob.glob(os.path.join(base_path, 'Default')) + \
                      glob.glob(os.path.join(base_path, 'Profile *'))
    elif browser_name == 'firefox':
        # macOS Firefox 路径
        base_path = os.path.expanduser('~/Library/Application Support/Firefox/Profiles/')
        if os.path.exists(base_path):
            profiles = [os.path.join(base_path, d) for d in os.listdir(base_path) 
                       if os.path.isdir(os.path.join(base_path, d))]
    elif browser_name == 'safari':
        # Safari 没有 profiles，只有默认位置
        profiles = ['safari-default']
    
    # 过滤有 cookies 文件的 profile
    valid_profiles = []
    for p in profiles:
        if browser_name in ['chrome', 'edge', 'brave']:
            c_path = os.path.join(p, 'Cookies')
            if os.path.exists(c_path):
                valid_profiles.append((p, os.path.getmtime(c_path)))
        elif browser_name == 'firefox':
            c_path = os.path.join(p, 'cookies.sqlite')
            if os.path.exists(c_path):
                valid_profiles.append((p, os.path.getmtime(c_path)))
        elif browser_name == 'safari':
            valid_profiles.append(('safari', 0))
    
    # 按修改时间升序排序（最新的最后处理）
    valid_profiles.sort(key=lambda x: x[1])
    return [p[0] for p in valid_profiles]


def extract_cookies_from_browser(browser_name, domain):
    """从指定浏览器提取 cookies"""
    all_cookies = {}
    profiles = get_browser_profiles(browser_name)
    
    for profile_path in profiles:
        try:
            if browser_name == 'chrome':
                if profile_path:
                    cookie_file = os.path.join(profile_path, 'Cookies')
                    cj = browser_cookie3.chrome(cookie_file=cookie_file, domain_name=domain)
                else:
                    cj = browser_cookie3.chrome(domain_name=domain)
            elif browser_name == 'edge':
                if profile_path:
                    cookie_file = os.path.join(profile_path, 'Cookies')
                    cj = browser_cookie3.chrome(cookie_file=cookie_file, domain_name=domain)
                else:
                    cj = browser_cookie3.edge(domain_name=domain)
            elif browser_name == 'brave':
                if profile_path:
                    cookie_file = os.path.join(profile_path, 'Cookies')
                    cj = browser_cookie3.chrome(cookie_file=cookie_file, domain_name=domain)
                else:
                    cj = browser_cookie3.chrome(domain_name=domain)
            elif browser_name == 'firefox':
                cj = browser_cookie3.firefox(domain_name=domain)
            elif browser_name == 'safari':
                try:
                    cj = browser_cookie3.safari(domain_name=domain)
                except:
                    continue  # Safari 可能有权限问题
            
            for cookie in cj:
                key = f"{cookie.name}|{cookie.domain}|{cookie.path}"
                # 智能合并逻辑：活跃 Profile 的非空 Cookie 优先
                if key not in all_cookies or cookie.value:
                    all_cookies[key] = {
                        'name': cookie.name,
                        'value': cookie.value,
                        'domain': cookie.domain,
                        'path': cookie.path,
                        'expires': cookie.expires,
                        'secure': bool(cookie.secure)
                    }
        except Exception:
            continue
            
    return list(all_cookies.values())


def extract_cookies_from_all_profiles(domain):
    """从所有支持的浏览器提取 cookies"""
    all_cookies = {}
    
    # 按优先级顺序尝试浏览器
    browsers = ['chrome', 'edge', 'brave', 'firefox', 'safari']
    
    for browser in browsers:
        try:
            cookies = extract_cookies_from_browser(browser, domain)
            for cookie in cookies:
                key = f"{cookie['name']}|{cookie['domain']}|{cookie['path']}"
                if key not in all_cookies or cookie.get('value'):
                    all_cookies[key] = cookie
        except Exception:
            continue
    
    return list(all_cookies.values())


def format_cookies(cj):
    cookies_list = []
    for cookie in cj:
        cookies_list.append({
            'name': cookie.name,
            'value': cookie.value,
            'domain': cookie.domain,
            'path': cookie.path,
            'expires': cookie.expires,
            'secure': bool(cookie.secure)
        })
    return cookies_list


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python3 extractor.py <domain>", file=sys.stderr)
        sys.exit(1)
        
    domain_to_extract = sys.argv[1]
    # 如果域名是以 . 开头，尝试提取带点和不带点的两种情况
    domains = [domain_to_extract]
    if domain_to_extract.startswith('.'):
        domains.append(domain_to_extract[1:])
    else:
        domains.append(f".{domain_to_extract}")
        
    results = []
    seen_keys = set()
    
    for d in set(domains):
        cookies = extract_cookies_from_all_profiles(d)
        for c in cookies:
            key = f"{c['name']}|{c['domain']}|{c['path']}"
            if key not in seen_keys:
                results.append(c)
                seen_keys.add(key)
    
    if results:
        print(json.dumps(results, indent=2))
        sys.exit(0)
    else:
        sys.exit(1)
