import { getDefaultApiUrl } from '../config/apiEndpoints';

/**
 * Cliente HTTP ligero y desacoplado para node-apiliq
 */
class ApiService {
  constructor() {
    this.defaultBaseUrl = getDefaultApiUrl();
  }

  normalizeUrl(url) {
    if (!url) return '';
    let clean = url.trim().replace(/\/+$/, '');
    if (clean.startsWith('localhost:') || clean.startsWith('127.0.0.1:') || clean === 'localhost') {
      clean = `http://${clean}`;
    } else if (!/^https?:\/\//i.test(clean)) {
      clean = `https://${clean}`;
    }
    return clean;
  }

  getBaseUrl() {
    return localStorage.getItem('api_liq_base_url') || this.defaultBaseUrl;
  }

  setBaseUrl(url) {
    const clean = this.normalizeUrl(url);
    if (clean) {
      localStorage.setItem('api_liq_base_url', clean);
    }
  }

  getAdminKey() {
    return localStorage.getItem('api_liq_admin_key') || '';
  }

  setAdminKey(key) {
    localStorage.setItem('api_liq_admin_key', key.trim());
  }

  clearAdminKey() {
    localStorage.removeItem('api_liq_admin_key');
    localStorage.removeItem('api_liq_last_activity');
  }

  clearAllStorage() {
    localStorage.removeItem('api_liq_admin_key');
    localStorage.removeItem('api_liq_last_activity');
    localStorage.removeItem('api_liq_base_url');
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (e) {
      console.warn('Error clearing storage:', e);
    }
  }

  async request(endpoint, options = {}) {
    const baseUrl = this.getBaseUrl();
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = `${baseUrl}${cleanEndpoint}`;

    const headers = {
      ...(options.headers || {})
    };

    const adminKey = this.getAdminKey();
    if (adminKey && !headers['X-Admin-Key']) {
      headers['X-Admin-Key'] = adminKey;
    }

    if (!(options.body instanceof FormData) && !(options.body instanceof Blob) && !headers['Content-Type'] && options.body) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(url, {
      ...options,
      headers
    });

    const isJson = (response.headers.get('content-type') || '').includes('application/json');
    const data = isJson ? await response.json() : await response.text();

    if (!response.ok) {
      const errorMsg = (typeof data === 'object' && (data.error || data.message)) 
        ? (data.error || data.message) 
        : `Error HTTP ${response.status}: ${response.statusText}`;
      const err = new Error(errorMsg);
      err.status = response.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  // --- Endpoints de Salud y Diagnóstico ---
  async getStatus() {
    return this.request('/api/status');
  }

  async getAdminHealth(testDb = false) {
    return this.request(`/api/admin/health${testDb ? '?testDb=true' : ''}`);
  }

  async getPoolStatus() {
    return this.request('/api/admin/pool-status');
  }

  async verifyAdminKey(keyOverride = null) {
    const options = { method: 'POST' };
    if (keyOverride) {
      options.headers = { 'X-Admin-Key': keyOverride.trim() };
    }
    return this.request('/api/admin/verify', options);
  }

  // --- Endpoints de Vistas ---
  async getViewsList() {
    return this.request('/api/view/list');
  }

  async getViewData(viewName, params = {}) {
    const query = new URLSearchParams();
    for (const [key, val] of Object.entries(params)) {
      if (val !== undefined && val !== null && val !== '') {
        query.append(key, val);
      }
    }
    const qStr = query.toString();
    return this.request(`/api/view/${viewName}${qStr ? '?' + qStr : ''}`);
  }

  async saveView(viewConfig) {
    return this.request('/api/view/save', {
      method: 'POST',
      body: JSON.stringify(viewConfig)
    });
  }

  async deleteView(viewName) {
    return this.request(`/api/view/${viewName}`, {
      method: 'DELETE'
    });
  }

  async refreshViews() {
    return this.request('/api/view/refresh', { method: 'POST' });
  }

  async initViewMapper() {
    return this.request('/api/admin/init-view-mapper', { method: 'POST' });
  }

  async executeSql(sql, binds = {}, limit = 50) {
    return this.request('/api/sql/execute', {
      method: 'POST',
      body: JSON.stringify({ sql, binds, limit })
    });
  }

  async importViewsJson(viewsObject) {
    return this.request('/api/view/import-json', {
      method: 'POST',
      body: JSON.stringify(viewsObject)
    });
  }

  // --- Endpoints de Procedimientos y Funciones ---
  async getProceduresList() {
    return this.request('/api/sp/list');
  }

  async getFunctionsList() {
    return this.request('/api/fn/list');
  }

  async syncOracleProcedures() {
    return this.request('/api/sp/sync-oracle', { method: 'POST' });
  }

  async executeProcedure(spName, body) {
    return this.request(`/api/sp/${spName}`, {
      method: 'POST',
      body: JSON.stringify(body)
    });
  }

  async executeFunction(fnName, body) {
    return this.request(`/api/fn/${fnName}`, {
      method: 'POST',
      body: JSON.stringify(body)
    });
  }

  // --- Endpoints de Importación de Tablas (Excel/CSV) ---
  async previewImportFile(file) {
    const baseUrl = this.getBaseUrl();
    const adminKey = this.getAdminKey();
    
    const response = await fetch(`${baseUrl}/api/import/preview`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name),
        'X-Admin-Key': adminKey
      },
      body: file
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `Error ${response.status} en preview`);
    }

    return response.json();
  }

  async executeImport(payload) {
    return this.request('/api/import/execute', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  // --- Endpoints de Administración RBAC (Roles, Menús, Permisos, Usuarios) ---
  async getRbacData() {
    try {
      const data = await this.request('/api/admin/rbac/data');
      return {
        roles: Array.isArray(data.roles) ? data.roles.map(r => ({
          ...r,
          IDROL: Number(r.IDROL ?? r.IdRol),
          DESCRIPCION: String(r.DESCRIPCION ?? r.Descripcion ?? '').trim()
        })) : [],
        menus: Array.isArray(data.menus) ? data.menus.map(m => ({
          ...m,
          IDMENU: Number(m.IDMENU ?? m.IdMenu ?? m.ID ?? m.Id),
          DESCRIPCION: String(m.DESCRIPCION ?? m.Descripcion ?? '').trim(),
          PATH: String(m.PATH ?? m.Path ?? '').trim()
        })) : [],
        roleMenus: Array.isArray(data.roleMenus) ? data.roleMenus.map(rm => ({
          ...rm,
          IDROL: Number(rm.IDROL ?? rm.IdRol),
          IDMENU: Number(rm.IDMENU ?? rm.IdMenu)
        })) : [],
        users: Array.isArray(data.users) ? data.users : [],
        isFallback: false
      };
    } catch (err) {
      // Fallback transparente si el endpoint no está disponible (ej. servidor desactualizado)
      if (err.status === 404) {
        console.warn('Fallback a endpoints de vistas para RBAC...');
        const [rolesRes, menusRes, roleMenusRes, usersRes] = await Promise.all([
          this.getViewData('roles').catch(() => []),
          this.getViewData('frontMenu').catch(() => []),
          this.getViewData('frontMenuRol').catch(() => []),
          this.getViewData('users').catch(() => [])
        ]);

        const roles = Array.isArray(rolesRes) ? rolesRes.map(r => ({
          IDROL: Number(r.IdRol ?? r.IDROL),
          DESCRIPCION: String(r.Descripcion ?? r.DESCRIPCION ?? '').trim()
        })) : [];

        const menus = Array.isArray(menusRes) ? menusRes.map(m => ({
          IDMENU: Number(m.Id ?? m.ID ?? m.IDMENU),
          DESCRIPCION: String(m.Descripcion ?? m.DESCRIPCION ?? '').trim(),
          PATH: String(m.Path ?? m.PATH ?? '').trim()
        })) : [];

        const roleMenus = Array.isArray(roleMenusRes) ? roleMenusRes.map(rm => ({
          IDROL: Number(rm.IdRol ?? rm.IDROL),
          IDMENU: Number(rm.IdMenu ?? rm.IDMENU)
        })) : [];

        const users = Array.isArray(usersRes) ? usersRes.map(u => ({
          IDUS: Number(u.Id ?? u.ID ?? u.IDUS),
          DNI: u.DNI,
          USUARIO: u.UserName ?? u.USERNAME ?? u.USUARIO,
          MAIL: u.email ?? u.EMAIL ?? u.MAIL,
          IDESTADOUS: u.Estado ?? u.ESTADO ?? u.IDESTADOUS,
          ROL: Number(u.Rol ?? u.ROL),
          APP: u.App ?? u.APP
        })) : [];

        return {
          roles,
          menus,
          roleMenus,
          users,
          isFallback: true
        };
      }
      throw err;
    }
  }

  async createRole(data) {
    return this.request('/api/admin/rbac/roles', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async updateRole(id, data) {
    return this.request(`/api/admin/rbac/roles/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async deleteRole(id) {
    return this.request(`/api/admin/rbac/roles/${id}`, {
      method: 'DELETE'
    });
  }

  async createMenu(data) {
    return this.request('/api/admin/rbac/menus', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async updateMenu(id, data) {
    return this.request(`/api/admin/rbac/menus/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async deleteMenu(id) {
    return this.request(`/api/admin/rbac/menus/${id}`, {
      method: 'DELETE'
    });
  }

  async saveRolePermissions(idRol, menuIds) {
    return this.request('/api/admin/rbac/permissions', {
      method: 'POST',
      body: JSON.stringify({ idRol, menuIds })
    });
  }

  async updateUserRole(idUs, rol) {
    return this.request(`/api/admin/rbac/users/${idUs}/role`, {
      method: 'PUT',
      body: JSON.stringify({ rol })
    });
  }
}

export const api = new ApiService();
