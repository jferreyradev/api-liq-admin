<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-800">
      <div>
        <div class="flex items-center gap-3">
          <div class="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-inner">
            <ShieldCheck class="w-6 h-6" />
          </div>
          <div>
            <h1 class="text-xl font-bold text-slate-100 flex items-center gap-2">
              Roles, Menús y Permisos (RBAC)
              <span class="text-xs px-2.5 py-0.5 rounded-full font-mono font-medium bg-slate-800 text-slate-400 border border-slate-700">
                Oracle 11g
              </span>
            </h1>
            <p class="text-xs text-slate-400 mt-0.5">
              Administración de roles (<code>SG_ROLES</code>), rutas de menú (<code>SG_MENU</code>), permisos cruzados (<code>SG_ROLES_MENU</code>) y asignación a usuarios (<code>SG_USUARIO</code>).
            </p>
          </div>
        </div>
      </div>

      <div class="flex items-center gap-2.5">
        <button
          @click="loadData"
          :disabled="store.rbacLoading"
          class="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition shadow-sm disabled:opacity-50"
          title="Recargar catálogo de roles y menús desde la base de datos"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': store.rbacLoading }" />
          <span>{{ store.rbacLoading ? 'Cargando...' : 'Recargar' }}</span>
        </button>
      </div>
    </div>

    <!-- Error Banner -->
    <div v-if="store.rbacError" class="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-start gap-3">
      <AlertTriangle class="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
      <div class="flex-1">
        <div class="font-bold">Error en operaciones RBAC</div>
        <div class="mt-0.5 text-rose-400/90 font-mono">{{ store.rbacError }}</div>
      </div>
    </div>

    <!-- Aviso de Servidor en Modo Fallback o Sin Clave Admin -->
    <div v-if="!store.adminKey" class="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-200 text-xs flex items-start gap-3">
      <AlertTriangle class="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
      <div class="flex-1">
        <div class="font-bold">Modo Solo Lectura</div>
        <div class="mt-0.5 text-amber-300/90">
          Para consultar y guardar cambios en Roles, Rutas y Permisos debes iniciar sesión con la clave <code>X-Admin-Key</code> del servidor activo (<code>{{ store.apiUrl }}</code>).
        </div>
      </div>
    </div>
    <div v-else-if="store.rbacIsFallback" class="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-200 text-xs flex items-start gap-3">
      <AlertTriangle class="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
      <div class="flex-1">
        <div class="font-bold">Backend en modo compatibilidad (solo lectura)</div>
        <div class="mt-0.5 text-amber-300/90">
          El servidor <code>{{ store.apiUrl }}</code> aún no expone los endpoints <code>/api/admin/rbac/*</code>. Actualiza y reinicia <code>node-apiliq</code> en ese servidor para poder guardar cambios.
        </div>
      </div>
    </div>

    <!-- Aviso si hay Paths Duplicados en SG_MENU -->
    <div v-if="duplicatePaths.length > 0" class="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-200 text-xs flex items-start gap-3">
      <AlertTriangle class="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
      <div class="flex-1">
        <div class="font-bold">Paths duplicados detectados en <code>SG_MENU</code></div>
        <div class="mt-0.5 text-cyan-300/90">
          Existen múltiples registros para: <code class="font-bold">{{ duplicatePaths.join(', ') }}</code>. Puedes eliminar el registro duplicado en la pestaña <b>Catálogo de Rutas &amp; Menús</b> para evitar confusiones en <code>liq-panel</code>.
        </div>
      </div>
    </div>

    <!-- Success Toast -->
    <transition enter-active-class="transition duration-300 ease-out" enter-from-class="transform translate-y-2 opacity-0" enter-to-class="transform translate-y-0 opacity-100" leave-active-class="transition duration-200 ease-in" leave-from-class="transform translate-y-0 opacity-100" leave-to-class="transform translate-y-2 opacity-0">
      <div v-if="successMessage" class="fixed bottom-6 right-6 z-50 p-4 rounded-xl bg-emerald-600 text-white shadow-2xl flex items-center gap-3 text-xs font-medium border border-emerald-400">
        <CheckCircle2 class="w-4 h-4 text-emerald-200" />
        <span>{{ successMessage }}</span>
      </div>
    </transition>

    <!-- Subpestañas Principales -->
    <div class="flex items-center gap-2 border-b border-slate-800 pb-2">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        @click="activeSubTab = tab.id"
        class="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all"
        :class="activeSubTab === tab.id
          ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 shadow-sm'
          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'"
      >
        <component :is="tab.icon" class="w-4 h-4" />
        <span>{{ tab.label }}</span>
        <span 
          v-if="tab.badge !== undefined"
          class="px-2 py-0.5 text-[10px] rounded-full font-mono"
          :class="activeSubTab === tab.id ? 'bg-indigo-500/30 text-indigo-200' : 'bg-slate-800 text-slate-400'"
        >
          {{ tab.badge }}
        </span>
      </button>
    </div>

    <!-- ==================================================================== -->
    <!-- TAB 1: MATRIZ DE PERMISOS POR ROL -->
    <!-- ==================================================================== -->
    <div v-if="activeSubTab === 'permissions'" class="space-y-5">
      <!-- Selector de Rol -->
      <div class="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-sm">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <h2 class="text-sm font-bold text-slate-200 flex items-center gap-2">
              <Shield class="w-4 h-4 text-indigo-400" />
              Seleccionar Rol para Configurar Permisos
            </h2>
            <p class="text-xs text-slate-400 mt-0.5">
              Elige un rol para visualizar y cambiar los accesos a rutas y pantallas de <code>liq-panel</code>.
            </p>
          </div>
          <button
            @click="openNewRoleModal"
            class="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-sm"
          >
            <Plus class="w-3.5 h-3.5" />
            <span>Nuevo Rol</span>
          </button>
        </div>

        <!-- Pills de Roles -->
        <div class="flex flex-wrap gap-2">
          <button
            v-for="role in store.rbacRoles"
            :key="role.IDROL"
            @click="selectRole(role.IDROL)"
            class="px-3.5 py-2 rounded-xl text-xs font-medium transition-all flex items-center gap-2.5 border"
            :class="selectedRoleId === role.IDROL
              ? 'bg-indigo-600 text-white border-indigo-400 shadow-md shadow-indigo-600/20'
              : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-800 hover:text-white'"
          >
            <span class="w-5 h-5 rounded-md bg-black/20 flex items-center justify-center font-mono text-[10px] font-bold">
              {{ role.IDROL }}
            </span>
            <span>{{ role.DESCRIPCION }}</span>
            <span 
              class="text-[10px] px-1.5 py-0.5 rounded-full"
              :class="selectedRoleId === role.IDROL ? 'bg-white/20 text-white' : 'bg-slate-700 text-slate-300'"
            >
              {{ getRoleAssignedCount(role.IDROL) }} rutas
            </span>
          </button>
        </div>
      </div>

      <!-- Detalle del Rol Seleccionado y Matriz -->
      <div v-if="selectedRole" class="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-sm space-y-4">
        <!-- Barra de herramientas del rol -->
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-mono font-bold text-base">
              {{ selectedRole.IDROL }}
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h3 class="text-base font-bold text-slate-100">{{ selectedRole.DESCRIPCION }}</h3>
                <button
                  @click="openEditRoleModal(selectedRole)"
                  class="p-1 rounded text-slate-400 hover:text-indigo-400 hover:bg-slate-800 transition"
                  title="Editar nombre del rol"
                >
                  <Edit2 class="w-3.5 h-3.5" />
                </button>
                <button
                  @click="confirmDeleteRole(selectedRole)"
                  class="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                  title="Eliminar rol"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </div>
              <div class="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                <span>Rutas habilitadas: <b class="text-indigo-400 font-mono">{{ tempMenuIds.length }}</b> de {{ store.rbacMenus.length }}</span>
                <span v-if="hasUnsavedPermissions" class="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                  ● Cambios sin guardar
                </span>
              </div>
            </div>
          </div>

          <!-- Acciones de guardado y filtrado -->
          <div class="flex flex-wrap items-center gap-2">
            <div class="relative w-full sm:w-56">
              <Search class="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                v-model="menuSearchQuery"
                type="text"
                placeholder="Filtrar rutas o paths..."
                class="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-slate-950 border border-slate-700 text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <button
              @click="toggleAllPermissions(true)"
              class="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 border border-slate-700 transition"
              title="Marcar todas las rutas para este rol"
            >
              Habilitar Todas
            </button>
            <button
              @click="toggleAllPermissions(false)"
              class="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 border border-slate-700 transition"
              title="Desmarcar todas las rutas"
            >
              Desmarcar Todas
            </button>
            <button
              v-if="hasUnsavedPermissions"
              @click="revertRolePermissions"
              class="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-slate-800 transition"
            >
              Revertir
            </button>

            <button
              @click="saveCurrentPermissions"
              :disabled="savingPermissions || !hasUnsavedPermissions"
              class="flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/20 transition disabled:opacity-50"
            >
              <Save class="w-3.5 h-3.5" :class="{ 'animate-spin': savingPermissions }" />
              <span>{{ savingPermissions ? 'Guardando...' : 'Guardar Permisos' }}</span>
            </button>
          </div>
        </div>

        <!-- Tabla de Rutas con Switch interactivo -->
        <div class="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="border-b border-slate-800 bg-slate-900/60 text-slate-400 font-medium">
                <th class="py-3 px-4 w-16 text-center">Acceso</th>
                <th class="py-3 px-4 w-16 font-mono">ID</th>
                <th class="py-3 px-4">Pantalla / Menú</th>
                <th class="py-3 px-4 font-mono">Path en Router (liq-panel)</th>
                <th class="py-3 px-4 text-right">Estado</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/60 font-sans">
              <tr
                v-for="menu in filteredMenus"
                :key="menu.IDMENU"
                @click="toggleMenu(menu.IDMENU)"
                class="hover:bg-slate-800/40 cursor-pointer transition"
                :class="{ 'bg-indigo-950/15': tempMenuIds.includes(menu.IDMENU) }"
              >
                <!-- Switch / Checkbox -->
                <td class="py-3 px-4 text-center" @click.stop>
                  <label class="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      :checked="tempMenuIds.includes(menu.IDMENU)"
                      @change="toggleMenu(menu.IDMENU)"
                      class="sr-only peer"
                    />
                    <div class="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                  </label>
                </td>

                <td class="py-3 px-4 font-mono text-slate-400 font-bold">
                  {{ menu.IDMENU }}
                </td>

                <td class="py-3 px-4 font-medium text-slate-200">
                  <div class="flex items-center gap-2">
                    <span>{{ menu.DESCRIPCION }}</span>
                    <span v-if="isIpsstRoute(menu.PATH)" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                      IPSST
                    </span>
                  </div>
                </td>

                <td class="py-3 px-4 font-mono">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="px-2 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-indigo-300">
                      {{ menu.PATH }}
                    </span>
                    <span v-if="isDuplicatePath(menu.PATH)" class="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/10 text-amber-300 border border-amber-500/20" title="Hay más de un menú con este mismo path">
                      Duplicado
                    </span>
                    <span v-if="getPathAliasHint(menu.PATH)" class="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-400 border border-slate-700" :title="getPathAliasHint(menu.PATH)">
                      {{ getPathAliasHint(menu.PATH) }}
                    </span>
                  </div>
                </td>

                <td class="py-3 px-4 text-right">
                  <span
                    class="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                    :class="tempMenuIds.includes(menu.IDMENU)
                      ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                      : 'bg-slate-800 text-slate-500 border border-slate-700'"
                  >
                    {{ tempMenuIds.includes(menu.IDMENU) ? 'Habilitado' : 'Denegado' }}
                  </span>
                </td>
              </tr>

              <tr v-if="filteredMenus.length === 0">
                <td colspan="5" class="py-8 text-center text-slate-500 text-xs">
                  No se encontraron rutas con el filtro "{{ menuSearchQuery }}"
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ==================================================================== -->
    <!-- TAB 2: CATÁLOGO DE RUTAS & MENÚ (SG_MENU) -->
    <!-- ==================================================================== -->
    <div v-else-if="activeSubTab === 'menus'" class="space-y-4">
      <div class="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-sm space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 class="text-sm font-bold text-slate-200 flex items-center gap-2">
              <Compass class="w-4 h-4 text-indigo-400" />
              Catálogo de Rutas y Menús del Sistema
            </h2>
            <p class="text-xs text-slate-400 mt-0.5">
              Rutas registradas en <code>US_SUELDO.SG_MENU</code> consumidas por el router de <code>liq-panel</code>.
            </p>
          </div>

          <div class="flex items-center gap-2">
            <button
              @click="openSuggestModal"
              class="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition shadow-sm"
              title="Detectar rutas estándar de liq-panel ausentes en la base de datos"
            >
              <Sparkles class="w-3.5 h-3.5" />
              <span>Sugerir Rutas liq-panel</span>
            </button>

            <button
              @click="openNewMenuModal"
              class="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-sm"
            >
              <Plus class="w-3.5 h-3.5" />
              <span>Nueva Ruta</span>
            </button>
          </div>
        </div>

        <!-- Tabla de Rutas -->
        <div class="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="border-b border-slate-800 bg-slate-900/60 text-slate-400 font-medium">
                <th class="py-3 px-4 font-mono w-20">ID Menú</th>
                <th class="py-3 px-4">Descripción / Título</th>
                <th class="py-3 px-4 font-mono">Path en Router</th>
                <th class="py-3 px-4">Roles con Acceso</th>
                <th class="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/60 font-sans">
              <tr
                v-for="menu in store.rbacMenus"
                :key="menu.IDMENU"
                class="hover:bg-slate-800/40 transition"
              >
                <td class="py-3 px-4 font-mono text-indigo-400 font-bold">
                  {{ menu.IDMENU }}
                </td>
                <td class="py-3 px-4 font-semibold text-slate-200">
                  <div class="flex items-center gap-2">
                    <span>{{ menu.DESCRIPCION }}</span>
                    <span v-if="isIpsstRoute(menu.PATH)" class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                      IPSST
                    </span>
                  </div>
                </td>
                <td class="py-3 px-4 font-mono">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="px-2 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-slate-300">
                      {{ menu.PATH }}
                    </span>
                    <span v-if="isDuplicatePath(menu.PATH)" class="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/10 text-amber-300 border border-amber-500/20">
                      Duplicado
                    </span>
                    <span v-if="getPathAliasHint(menu.PATH)" class="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-400 border border-slate-700">
                      {{ getPathAliasHint(menu.PATH) }}
                    </span>
                  </div>
                </td>
                <td class="py-3 px-4">
                  <div class="flex flex-wrap gap-1">
                    <span
                      v-for="role in getRolesWithMenu(menu.IDMENU)"
                      :key="role.IDROL"
                      class="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300 border border-slate-700"
                    >
                      {{ role.DESCRIPCION }}
                    </span>
                    <span v-if="getRolesWithMenu(menu.IDMENU).length === 0" class="text-slate-500 italic text-[11px]">
                      Ninguno asignado
                    </span>
                  </div>
                </td>
                <td class="py-3 px-4 text-right">
                  <div class="flex items-center justify-end gap-1.5">
                    <button
                      @click="openEditMenuModal(menu)"
                      class="p-1.5 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-slate-800 transition"
                      title="Editar ruta"
                    >
                      <Edit2 class="w-3.5 h-3.5" />
                    </button>
                    <button
                      @click="confirmDeleteMenu(menu)"
                      class="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                      title="Eliminar ruta de menú"
                    >
                      <Trash2 class="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>

              <tr v-if="store.rbacMenus.length === 0">
                <td colspan="5" class="py-8 text-center text-slate-500 text-xs">
                  No se encontraron rutas registradas en <code>SG_MENU</code>.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ==================================================================== -->
    <!-- TAB 3: ASIGNACIÓN DE ROLES A USUARIOS (SG_USUARIO) -->
    <!-- ==================================================================== -->
    <div v-else-if="activeSubTab === 'users'" class="space-y-4">
      <div class="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-sm space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 class="text-sm font-bold text-slate-200 flex items-center gap-2">
              <Users class="w-4 h-4 text-indigo-400" />
              Asignación de Roles a Usuarios
            </h2>
            <p class="text-xs text-slate-400 mt-0.5">
              Modifica directamente el rol asignado a cada usuario en la tabla <code>US_SUELDO.SG_USUARIO</code>.
            </p>
          </div>

          <div class="relative w-full sm:w-64">
            <Search class="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              v-model="userSearchQuery"
              type="text"
              placeholder="Buscar por usuario, DNI o mail..."
              class="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-slate-950 border border-slate-700 text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <!-- Tabla de Usuarios -->
        <div class="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="border-b border-slate-800 bg-slate-900/60 text-slate-400 font-medium">
                <th class="py-3 px-4 font-mono w-16">ID</th>
                <th class="py-3 px-4">Usuario</th>
                <th class="py-3 px-4 font-mono">DNI</th>
                <th class="py-3 px-4">Correo</th>
                <th class="py-3 px-4">Estado</th>
                <th class="py-3 px-4 w-60">Rol Asignado</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/60 font-sans">
              <tr
                v-for="user in filteredUsers"
                :key="user.IDUS"
                class="hover:bg-slate-800/40 transition"
              >
                <td class="py-3 px-4 font-mono text-slate-400 font-bold">
                  {{ user.IDUS }}
                </td>

                <td class="py-3 px-4 font-bold text-slate-100 flex items-center gap-2">
                  <div class="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center text-[10px] text-indigo-400 font-bold border border-slate-700">
                    {{ (user.USUARIO || 'U').charAt(0).toUpperCase() }}
                  </div>
                  <span>{{ user.USUARIO }}</span>
                </td>

                <td class="py-3 px-4 font-mono text-slate-300">
                  {{ user.DNI || '-' }}
                </td>

                <td class="py-3 px-4 text-slate-400">
                  {{ user.MAIL || '-' }}
                </td>

                <td class="py-3 px-4">
                  <span
                    class="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                    :class="user.IDESTADOUS === 1 || user.IDESTADOUS === '1'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'"
                  >
                    {{ user.IDESTADOUS === 1 || user.IDESTADOUS === '1' ? 'Activo' : `Estado ${user.IDESTADOUS}` }}
                  </span>
                </td>

                <td class="py-3 px-4">
                  <div class="flex items-center gap-2">
                    <select
                      :value="user.ROL"
                      @change="handleUserRoleChange(user, $event.target.value)"
                      class="px-2.5 py-1.5 rounded-lg text-xs bg-slate-900 border border-slate-700 text-slate-200 focus:outline-none focus:border-indigo-500 font-medium"
                    >
                      <option v-for="role in store.rbacRoles" :key="role.IDROL" :value="role.IDROL">
                        Rol {{ role.IDROL }}: {{ role.DESCRIPCION }}
                      </option>
                    </select>
                  </div>
                </td>
              </tr>

              <tr v-if="filteredUsers.length === 0">
                <td colspan="6" class="py-8 text-center text-slate-500 text-xs">
                  No se encontraron usuarios que coincidan con "{{ userSearchQuery }}"
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ==================================================================== -->
    <!-- MODAL: CREAR / EDITAR ROL -->
    <!-- ==================================================================== -->
    <div v-if="showRoleModal" class="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div class="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
        <div class="flex items-center justify-between pb-3 border-b border-slate-800">
          <h3 class="text-base font-bold text-slate-100 flex items-center gap-2">
            <Shield class="w-4 h-4 text-indigo-400" />
            <span>{{ isEditingRole ? 'Editar Rol' : 'Crear Nuevo Rol' }}</span>
          </h3>
          <button @click="showRoleModal = false" class="text-slate-400 hover:text-white">
            <X class="w-4 h-4" />
          </button>
        </div>

        <div class="space-y-3 text-xs">
          <div>
            <label class="block font-medium text-slate-300 mb-1">ID Rol (Numérico opcional en alta)</label>
            <input
              v-model="roleForm.idRol"
              :disabled="isEditingRole"
              type="number"
              placeholder="Ej: 6 (o dejar vacío para autoincrementar)"
              class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 disabled:opacity-50 font-mono"
            />
          </div>

          <div>
            <label class="block font-medium text-slate-300 mb-1">Descripción del Rol *</label>
            <input
              v-model="roleForm.descripcion"
              type="text"
              placeholder="Ej: IPSST, Liquidador, Auditor..."
              class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 font-medium"
            />
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-3 border-t border-slate-800">
          <button
            @click="showRoleModal = false"
            class="px-4 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
          >
            Cancelar
          </button>
          <button
            @click="saveRoleForm"
            :disabled="!roleForm.descripcion.trim()"
            class="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition disabled:opacity-50"
          >
            {{ isEditingRole ? 'Actualizar Rol' : 'Guardar Rol' }}
          </button>
        </div>
      </div>
    </div>

    <!-- ==================================================================== -->
    <!-- MODAL: CREAR / EDITAR MENÚ -->
    <!-- ==================================================================== -->
    <div v-if="showMenuModal" class="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div class="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
        <div class="flex items-center justify-between pb-3 border-b border-slate-800">
          <h3 class="text-base font-bold text-slate-100 flex items-center gap-2">
            <Compass class="w-4 h-4 text-indigo-400" />
            <span>{{ isEditingMenu ? 'Editar Ruta de Menú' : 'Nueva Ruta de Menú' }}</span>
          </h3>
          <button @click="showMenuModal = false" class="text-slate-400 hover:text-white">
            <X class="w-4 h-4" />
          </button>
        </div>

        <div class="space-y-3 text-xs">
          <div>
            <label class="block font-medium text-slate-300 mb-1">ID Menú (Opcional en alta)</label>
            <input
              v-model="menuForm.idMenu"
              :disabled="isEditingMenu"
              type="number"
              placeholder="Ej: 7 (o dejar vacío para autoincrementar)"
              class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 disabled:opacity-50 font-mono"
            />
          </div>

          <div>
            <label class="block font-medium text-slate-300 mb-1">Descripción / Título del Menú *</label>
            <input
              v-model="menuForm.descripcion"
              type="text"
              placeholder="Ej: Obra Social IPSST, Hojas de Novedades..."
              class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 font-medium"
            />
          </div>

          <div>
            <label class="block font-medium text-slate-300 mb-1">Path del Router (liq-panel) *</label>
            <input
              v-model="menuForm.path"
              type="text"
              placeholder="Ej: /ipsst, /hojas, /boletas..."
              class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 font-mono"
            />
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-3 border-t border-slate-800">
          <button
            @click="showMenuModal = false"
            class="px-4 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
          >
            Cancelar
          </button>
          <button
            @click="saveMenuForm"
            :disabled="!menuForm.descripcion.trim() || !menuForm.path.trim()"
            class="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition disabled:opacity-50"
          >
            {{ isEditingMenu ? 'Actualizar Ruta' : 'Guardar Ruta' }}
          </button>
        </div>
      </div>
    </div>

    <!-- ==================================================================== -->
    <!-- MODAL: SUGERIR RUTAS CONOCIDAS DE LIQ-PANEL -->
    <!-- ==================================================================== -->
    <div v-if="showSuggestModal" class="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div class="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl p-6 shadow-2xl space-y-4">
        <div class="flex items-center justify-between pb-3 border-b border-slate-800">
          <h3 class="text-base font-bold text-slate-100 flex items-center gap-2">
            <Sparkles class="w-4 h-4 text-amber-400" />
            <span>Sugerencias de Rutas Estándar (liq-panel)</span>
          </h3>
          <button @click="showSuggestModal = false" class="text-slate-400 hover:text-white">
            <X class="w-4 h-4" />
          </button>
        </div>

        <p class="text-xs text-slate-400">
          A continuación se muestran las rutas registradas en el router de <code>liq-panel</code>. Puedes agregar al catálogo las que falten en <code>SG_MENU</code> con un solo clic.
        </p>

        <div class="max-h-72 overflow-y-auto space-y-2 pr-1">
          <div
            v-for="suggested in knownRoutes"
            :key="suggested.path"
            class="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3 text-xs"
          >
            <div>
              <div class="font-bold text-slate-200">{{ suggested.title }}</div>
              <div class="font-mono text-indigo-400 text-[11px] mt-0.5">{{ suggested.path }}</div>
            </div>

            <div>
              <span
                v-if="isRouteAlreadyRegistered(suggested.path)"
                class="px-2 py-1 rounded-md text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
              >
                ✓ Ya registrada
              </span>
              <button
                v-else
                @click="addSuggestedRoute(suggested)"
                class="px-3 py-1 rounded-md text-[11px] font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition flex items-center gap-1.5"
              >
                <Plus class="w-3 h-3" />
                <span>Agregar</span>
              </button>
            </div>
          </div>
        </div>

        <div class="flex justify-end pt-3 border-t border-slate-800">
          <button
            @click="showSuggestModal = false"
            class="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>

    <!-- ==================================================================== -->
    <!-- MODAL CONFIRMACIÓN: ELIMINAR ROL -->
    <!-- ==================================================================== -->
    <div v-if="roleToDelete" class="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div class="bg-slate-900 border border-rose-500/30 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
        <div class="w-12 h-12 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center justify-center mx-auto">
          <AlertTriangle class="w-6 h-6" />
        </div>
        <div class="text-center space-y-1">
          <h3 class="text-base font-bold text-slate-100">¿Eliminar Rol {{ roleToDelete.IDROL }}?</h3>
          <p class="text-xs text-slate-400">
            Se eliminará el rol <b>"{{ roleToDelete.DESCRIPCION }}"</b> y todas sus asignaciones en <code>SG_ROLES_MENU</code>.
          </p>
        </div>
        <div class="flex justify-center gap-3 pt-2">
          <button
            @click="roleToDelete = null"
            class="px-4 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
          >
            Cancelar
          </button>
          <button
            @click="executeDeleteRole"
            class="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition"
          >
            Confirmar y Eliminar
          </button>
        </div>
      </div>
    </div>

    <!-- ==================================================================== -->
    <!-- MODAL CONFIRMACIÓN: ELIMINAR MENÚ -->
    <!-- ==================================================================== -->
    <div v-if="menuToDelete" class="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div class="bg-slate-900 border border-rose-500/30 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
        <div class="w-12 h-12 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center justify-center mx-auto">
          <AlertTriangle class="w-6 h-6" />
        </div>
        <div class="text-center space-y-1">
          <h3 class="text-base font-bold text-slate-100">¿Eliminar Ruta de Menú?</h3>
          <p class="text-xs text-slate-400">
            Se eliminará <b>"{{ menuToDelete.DESCRIPCION }}"</b> (<code>{{ menuToDelete.PATH }}</code>) y se revocará de todos los roles.
          </p>
        </div>
        <div class="flex justify-center gap-3 pt-2">
          <button
            @click="menuToDelete = null"
            class="px-4 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
          >
            Cancelar
          </button>
          <button
            @click="executeDeleteMenu"
            class="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition"
          >
            Confirmar y Eliminar
          </button>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useAdminStore } from '../stores/adminStore';
import {
  ShieldCheck,
  Shield,
  Compass,
  Users,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Edit2,
  Trash2,
  Search,
  Save,
  Sparkles,
  X
} from '@lucide/vue';

const store = useAdminStore();

// Subpestañas
const activeSubTab = ref('permissions');
const tabs = computed(() => [
  { id: 'permissions', label: 'Matriz de Permisos por Rol', icon: Shield, badge: store.rbacRoles.length || undefined },
  { id: 'menus', label: 'Catálogo de Rutas & Menús', icon: Compass, badge: store.rbacMenus.length || undefined },
  { id: 'users', label: 'Asignación de Usuarios', icon: Users, badge: store.rbacUsers.length || undefined }
]);

// Mensaje de éxito
const successMessage = ref('');
function showSuccess(msg) {
  successMessage.value = msg;
  setTimeout(() => {
    successMessage.value = '';
  }, 3500);
}

// Estado de Matriz de Permisos
const selectedRoleId = ref(null);
const tempMenuIds = ref([]);
const originalMenuIds = ref([]);
const menuSearchQuery = ref('');
const savingPermissions = ref(false);

const selectedRole = computed(() => {
  return store.rbacRoles.find(r => Number(r.IDROL) === Number(selectedRoleId.value)) || null;
});

const duplicatePaths = computed(() => {
  const counts = {};
  for (const m of store.rbacMenus) {
    const p = (m.PATH || '').toLowerCase().trim();
    if (!p) continue;
    counts[p] = (counts[p] || 0) + 1;
  }
  return Object.keys(counts).filter(p => counts[p] > 1);
});

function isDuplicatePath(path) {
  const p = (path || '').toLowerCase().trim();
  return duplicatePaths.value.includes(p);
}

function getPathAliasHint(path) {
  const p = (path || '').toLowerCase().trim();
  if (p === '/operacion' || p === '/procesos' || p === '/proceso') return 'alias → /operaciones';
  if (p === '/acred') return 'alias → /acredit';
  if (p === '/archivos') return 'comparte vista con /ipsst';
  if (p === '/conceptos-cargo') return 'alias → /conceptos';
  return '';
}

const hasUnsavedPermissions = computed(() => {
  if (tempMenuIds.value.length !== originalMenuIds.value.length) return true;
  const setOriginal = new Set(originalMenuIds.value.map(Number));
  return tempMenuIds.value.some(id => !setOriginal.has(Number(id)));
});

const filteredMenus = computed(() => {
  const q = menuSearchQuery.value.trim().toLowerCase();
  if (!q) return store.rbacMenus;
  return store.rbacMenus.filter(m => 
    (m.DESCRIPCION || '').toLowerCase().includes(q) ||
    (m.PATH || '').toLowerCase().includes(q) ||
    String(m.IDMENU).includes(q)
  );
});

function selectRole(idRol) {
  selectedRoleId.value = Number(idRol);
  loadRolePermissions(selectedRoleId.value);
}

function loadRolePermissions(idRol) {
  const assigned = store.rbacRoleMenus
    .filter(rm => Number(rm.IDROL) === Number(idRol))
    .map(rm => Number(rm.IDMENU));
  tempMenuIds.value = [...new Set(assigned)];
  originalMenuIds.value = [...new Set(assigned)];
}

function toggleMenu(idMenu) {
  const id = Number(idMenu);
  const idx = tempMenuIds.value.indexOf(id);
  if (idx >= 0) {
    tempMenuIds.value.splice(idx, 1);
  } else {
    tempMenuIds.value.push(id);
  }
}

function toggleAllPermissions(enable) {
  if (enable) {
    tempMenuIds.value = store.rbacMenus.map(m => Number(m.IDMENU));
  } else {
    tempMenuIds.value = [];
  }
}

function revertRolePermissions() {
  tempMenuIds.value = [...originalMenuIds.value];
}

async function saveCurrentPermissions() {
  if (selectedRoleId.value === null || selectedRoleId.value === undefined) return;
  savingPermissions.value = true;
  try {
    await store.saveRolePermissions(selectedRoleId.value, tempMenuIds.value);
    loadRolePermissions(selectedRoleId.value);
    showSuccess(`Permisos del rol ${selectedRoleId.value} guardados exitosamente`);
  } catch (err) {
    // el error ya se muestra en el banner vía store.rbacError
  } finally {
    savingPermissions.value = false;
  }
}

function getRoleAssignedCount(idRol) {
  return store.rbacRoleMenus.filter(rm => Number(rm.IDROL) === Number(idRol)).length;
}

function getRolesWithMenu(idMenu) {
  const roleIds = store.rbacRoleMenus
    .filter(rm => Number(rm.IDMENU) === Number(idMenu))
    .map(rm => Number(rm.IDROL));
  return store.rbacRoles.filter(r => roleIds.includes(Number(r.IDROL)));
}

function isIpsstRoute(path) {
  const p = (path || '').toLowerCase();
  return p.includes('ipsst') || p.includes('archivo');
}

// Búsqueda de Usuarios
const userSearchQuery = ref('');
const filteredUsers = computed(() => {
  const q = userSearchQuery.value.trim().toLowerCase();
  if (!q) return store.rbacUsers;
  return store.rbacUsers.filter(u =>
    (u.USUARIO || '').toLowerCase().includes(q) ||
    (u.DNI || '').toLowerCase().includes(q) ||
    (u.MAIL || '').toLowerCase().includes(q)
  );
});

async function handleUserRoleChange(user, newRoleId) {
  const rolNum = parseInt(newRoleId, 10);
  if (isNaN(rolNum)) return;
  try {
    await store.updateUserRole(user.IDUS, rolNum);
    showSuccess(`Rol de "${user.USUARIO}" actualizado al Rol ${rolNum}`);
  } catch (err) {
    // manejado en el store
  }
}

// Modal Rol
const showRoleModal = ref(false);
const isEditingRole = ref(false);
const roleForm = ref({ idRol: null, descripcion: '' });
const roleToDelete = ref(null);

function openNewRoleModal() {
  isEditingRole.value = false;
  roleForm.value = { idRol: null, descripcion: '' };
  showRoleModal.value = true;
}

function openEditRoleModal(role) {
  isEditingRole.value = true;
  roleForm.value = { idRol: role.IDROL, descripcion: role.DESCRIPCION };
  showRoleModal.value = true;
}

async function saveRoleForm() {
  try {
    if (isEditingRole.value) {
      await store.updateRole(roleForm.value.idRol, { descripcion: roleForm.value.descripcion });
      showSuccess(`Rol ${roleForm.value.idRol} actualizado correctamente`);
    } else {
      await store.createRole({ idRol: roleForm.value.idRol, descripcion: roleForm.value.descripcion });
      showSuccess(`Nuevo rol "${roleForm.value.descripcion}" creado`);
    }
    showRoleModal.value = false;
  } catch (err) {
    // manejado en el store
  }
}

function confirmDeleteRole(role) {
  roleToDelete.value = role;
}

async function executeDeleteRole() {
  if (!roleToDelete.value) return;
  try {
    const id = roleToDelete.value.IDROL;
    await store.deleteRole(id);
    showSuccess(`Rol ${id} eliminado correctamente`);
    roleToDelete.value = null;
    if (selectedRoleId.value === id) {
      selectedRoleId.value = store.rbacRoles[0]?.IDROL || null;
      if (selectedRoleId.value) loadRolePermissions(selectedRoleId.value);
    }
  } catch (err) {
    // manejado en el store
  }
}

// Modal Menú
const showMenuModal = ref(false);
const isEditingMenu = ref(false);
const menuForm = ref({ idMenu: null, descripcion: '', path: '' });
const menuToDelete = ref(null);

function openNewMenuModal() {
  isEditingMenu.value = false;
  menuForm.value = { idMenu: null, descripcion: '', path: '' };
  showMenuModal.value = true;
}

function openEditMenuModal(menu) {
  isEditingMenu.value = true;
  menuForm.value = { idMenu: menu.IDMENU, descripcion: menu.DESCRIPCION, path: menu.PATH };
  showMenuModal.value = true;
}

async function saveMenuForm() {
  try {
    if (isEditingMenu.value) {
      await store.updateMenu(menuForm.value.idMenu, {
        descripcion: menuForm.value.descripcion,
        path: menuForm.value.path
      });
      showSuccess(`Ruta ${menuForm.value.idMenu} actualizada`);
    } else {
      await store.createMenu({
        idMenu: menuForm.value.idMenu,
        descripcion: menuForm.value.descripcion,
        path: menuForm.value.path
      });
      showSuccess(`Ruta "${menuForm.value.descripcion}" creada`);
    }
    showMenuModal.value = false;
  } catch (err) {
    // manejado en el store
  }
}

function confirmDeleteMenu(menu) {
  menuToDelete.value = menu;
}

async function executeDeleteMenu() {
  if (!menuToDelete.value) return;
  try {
    const id = menuToDelete.value.IDMENU;
    await store.deleteMenu(id);
    showSuccess(`Menú ${id} eliminado correctamente`);
    menuToDelete.value = null;
    if (selectedRoleId.value) {
      loadRolePermissions(selectedRoleId.value);
    }
  } catch (err) {
    // manejado en el store
  }
}

// Modal Sugerencias de Rutas
const showSuggestModal = ref(false);
const knownRoutes = [
  { path: '/panel', title: 'Panel General y Liquidaciones' },
  { path: '/boletas', title: 'Boletas de Sueldo' },
  { path: '/agentes', title: 'Padrón de Agentes' },
  { path: '/cargos', title: 'Cargos y Plantas' },
  { path: '/conceptos', title: 'Cargos y Conceptos a Liquidar' },
  { path: '/hojas', title: 'Novedades y Hojas (incluye Carga de Novedades)' },
  { path: '/operaciones', title: 'Operaciones y Procesos' },
  { path: '/acredit', title: 'Acreditación Bancaria' },
  { path: '/prevision', title: 'Previsión Social' },
  { path: '/ipsst', title: 'Gestión de IPSST' },
  { path: '/repo', title: 'Reportes y Estadísticas' },
  { path: '/validaciones', title: 'Validaciones y Auditoría' },
  { path: '/users', title: 'Administración de Usuarios' }
];

function isRouteAlreadyRegistered(path) {
  const p = path.toLowerCase().trim();
  return store.rbacMenus.some(m => (m.PATH || '').toLowerCase().trim() === p);
}

function openSuggestModal() {
  showSuggestModal.value = true;
}

async function addSuggestedRoute(suggested) {
  try {
    await store.createMenu({
      descripcion: suggested.title,
      path: suggested.path
    });
    showSuccess(`Ruta "${suggested.path}" agregada exitosamente`);
  } catch (err) {
    // manejado en el store
  }
}

// Carga Inicial
async function loadData() {
  try {
    await store.fetchRbacData();
    const stillExists = store.rbacRoles.some(r => Number(r.IDROL) === Number(selectedRoleId.value));
    if ((!selectedRoleId.value || !stillExists) && store.rbacRoles.length > 0) {
      selectedRoleId.value = Number(store.rbacRoles[0].IDROL);
    }
    if (selectedRoleId.value !== null && selectedRoleId.value !== undefined) {
      loadRolePermissions(selectedRoleId.value);
    }
  } catch (err) {
    console.warn('Error inicial RBAC:', err);
  }
}

// Recargar automáticamente si el usuario cambia de servidor en el Navbar
watch(() => store.apiUrl, () => {
  selectedRoleId.value = null;
  tempMenuIds.value = [];
  originalMenuIds.value = [];
  loadData();
});

onMounted(() => {
  loadData();
});
</script>
