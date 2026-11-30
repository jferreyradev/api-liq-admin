<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-slate-100 tracking-tight">Importador Masivo de Tablas</h1>
        <p class="text-sm text-slate-400">Carga masiva por lotes hacia tablas de Oracle con validación de tipos e introspección de esquema.</p>
      </div>
    </div>

    <!-- Step 1: Upload File Box -->
    <div class="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-sm">
      <h2 class="text-sm font-semibold text-slate-200 mb-3 flex items-center gap-2">
        <span class="w-5 h-5 rounded-full bg-indigo-600/20 text-indigo-400 flex items-center justify-center text-xs font-bold">1</span>
        Seleccionar Archivo (Excel, CSV o TXT Delimitado)
      </h2>

      <div 
        @dragover.prevent="isDragging = true"
        @dragleave.prevent="isDragging = false"
        @drop.prevent="handleDrop"
        class="border-2 border-dashed rounded-xl p-8 text-center transition cursor-pointer"
        :class="isDragging ? 'border-indigo-500 bg-indigo-500/5' : 'border-slate-800 hover:border-slate-700 bg-slate-950/40'"
        @click="$refs.fileInput.click()"
      >
        <input 
          ref="fileInput" 
          type="file" 
          accept=".xlsx,.xls,.csv,.txt,.tsv" 
          class="hidden" 
          @change="handleFileChange" 
        />
        <div class="w-12 h-12 rounded-xl bg-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-3">
          <UploadCloud class="w-6 h-6 text-indigo-400" />
        </div>
        <div class="text-xs font-medium text-slate-200">
          <span class="text-indigo-400 font-semibold">Haz clic para subir</span> o arrastra y suelta tu archivo aquí
        </div>
        <div class="text-[11px] text-slate-500 mt-1">
          Archivos compatibles: .xlsx, .xls, .csv, .txt, .tsv delimitados (hasta 50 MB)
        </div>
      </div>

      <!-- File Details if loaded -->
      <div v-if="selectedFile" class="mt-4 space-y-3">
        <div class="p-3 bg-slate-950/60 border border-slate-800 rounded-lg flex items-center justify-between text-xs">
          <div class="flex items-center gap-2">
            <FileSpreadsheet class="w-4 h-4 text-emerald-400" />
            <span class="font-mono text-slate-200">{{ selectedFile.name }}</span>
            <span class="text-slate-500 font-mono">({{ (selectedFile.size / 1024).toFixed(1) }} KB)</span>
          </div>
          <button 
            @click="uploadAndPreview" 
            :disabled="isPreviewing"
            class="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer"
          >
            <Eye class="w-3.5 h-3.5" />
            <span>{{ isPreviewing ? 'Analizando...' : 'Previsualizar y Mapear' }}</span>
          </button>
        </div>

        <!-- Opción para texto plano continuo (cadena de caracteres sin encabezado) -->
        <div class="p-3 bg-indigo-950/40 border border-indigo-800/60 rounded-xl text-xs space-y-2">
          <label class="flex items-center gap-2 cursor-pointer text-indigo-300 font-medium">
            <input 
              v-model="isRawTextMode" 
              type="checkbox" 
              class="rounded bg-slate-950 border-slate-700 text-indigo-600 focus:ring-0 cursor-pointer" 
            />
            <span>Tratar como archivo de texto plano (1 registro de cadena por renglón sin encabezados)</span>
          </label>
          <div v-if="isRawTextMode" class="flex items-center gap-2 pl-6">
            <span class="text-slate-400 text-[11px]">Guardar cada renglón en la columna:</span>
            <input 
              v-model="rawTextColumn" 
              type="text" 
              placeholder="CADENA" 
              class="bg-slate-900 border border-indigo-700/60 rounded px-2.5 py-1 text-emerald-400 font-mono text-xs uppercase w-36 focus:outline-none focus:border-indigo-400"
            />
            <span class="text-slate-500 text-[11px] font-mono">Ej: CADENA, LINEA, etc.</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Step 2: Mapping & Execution -->
    <div v-if="previewData" class="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-sm space-y-6">
      <h2 class="text-sm font-semibold text-slate-200 flex items-center gap-2">
        <span class="w-5 h-5 rounded-full bg-indigo-600/20 text-indigo-400 flex items-center justify-center text-xs font-bold">2</span>
        Configuración de Destino y Mapeo
      </h2>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <label class="block text-slate-400 font-medium mb-1">Nombre de la Tabla en Oracle:</label>
          <input 
            v-model="targetTable" 
            type="text" 
            placeholder="ej: NOVIPSST o TEMP_IMPORT" 
            class="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-slate-100 font-mono uppercase focus:outline-none focus:border-indigo-500" 
          />
        </div>

        <div class="flex items-center gap-6 pt-5">
          <label class="flex items-center gap-2 cursor-pointer text-slate-300">
            <input v-model="truncateBefore" type="checkbox" class="rounded bg-slate-950 border-slate-700 text-indigo-600 focus:ring-0" />
            <span>Truncar tabla antes de insertar</span>
          </label>
          <label class="flex items-center gap-2 cursor-pointer text-slate-300">
            <input v-model="isAtomic" type="checkbox" class="rounded bg-slate-950 border-slate-700 text-indigo-600 focus:ring-0" />
            <span>Transacción atómica (Rollback total ante error)</span>
          </label>
        </div>
      </div>

      <!-- Preview Sample Rows -->
      <div>
        <div class="text-xs font-medium text-slate-400 mb-2">Muestra de datos encontrada (primeras filas):</div>
        <div class="overflow-x-auto bg-slate-950 border border-slate-800 rounded-lg max-h-48">
          <table class="w-full text-left text-xs text-slate-300 font-mono">
            <thead class="bg-slate-900 text-slate-400 border-b border-slate-800 sticky top-0">
              <tr>
                <th v-for="col in previewData.columns" :key="col" class="px-3 py-2 whitespace-nowrap">{{ col }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/50">
              <tr v-for="(row, idx) in previewData.sampleRows" :key="idx">
                <td v-for="col in previewData.columns" :key="col" class="px-3 py-1.5 whitespace-nowrap text-slate-300">{{ row[col] }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Column Mapping Controls -->
      <div class="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800 space-y-2">
        <div class="flex items-center justify-between text-xs">
          <span class="font-medium text-slate-300">Mapeo de Columnas hacia Oracle:</span>
          <span class="text-[11px] text-slate-500 font-mono">Archivo ➔ Tabla</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
          <div 
            v-for="col in previewData.columns" 
            :key="col"
            class="flex items-center gap-2 bg-slate-900 border border-slate-700/60 rounded px-2.5 py-1.5 text-xs"
          >
            <span class="text-slate-400 font-mono truncate flex-1 text-[11px]" :title="col">
              {{ col }}
            </span>
            <span class="text-slate-600">➔</span>
            <input 
              v-model="columnMapping[col]"
              type="text"
              class="w-32 bg-slate-950 border border-slate-700 rounded px-2 py-0.5 font-mono text-emerald-400 text-xs uppercase focus:outline-none focus:border-indigo-500"
              placeholder="COLUMNA_ORACLE"
            />
          </div>
        </div>
      </div>

      <!-- Execute Import Button -->
      <div class="pt-4 border-t border-slate-800 flex justify-end">
        <button 
          @click="promptImportConfirm" 
          :disabled="isExecutingImport || !targetTable.trim()"
          class="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-lg text-xs font-semibold transition shadow-md shadow-emerald-600/20 disabled:opacity-50"
        >
          <CheckCircle class="w-4 h-4" />
          <span>{{ isExecutingImport ? 'Insertando en Oracle (executeMany)...' : 'Iniciar Carga Masiva a Oracle' }}</span>
        </button>
      </div>
    </div>

    <!-- Modal de Confirmación de Carga Masiva -->
    <div 
      v-if="showImportConfirmModal" 
      class="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      @click.self="showImportConfirmModal = false"
    >
      <div class="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-150">
        <!-- Header -->
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <AlertTriangle class="w-5 h-5" />
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-100">Confirmar Carga Masiva</h3>
              <p class="text-xs text-slate-400">Inserción en lote (executeMany) en Oracle 11g</p>
            </div>
          </div>
          <button 
            type="button"
            @click="showImportConfirmModal = false" 
            class="text-slate-400 hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-800 transition"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Body -->
        <div class="space-y-3.5 text-xs">
          <div class="bg-slate-950/70 p-3.5 rounded-xl border border-slate-800 space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="text-slate-400">Tabla destino en Oracle:</span>
              <span class="font-mono font-bold text-emerald-400 text-sm bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/60">
                {{ targetTable.trim().toUpperCase() }}
              </span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-400">Archivo de origen:</span>
              <span class="font-mono text-slate-200 truncate max-w-[240px]">{{ selectedFile?.name }}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-400">Columnas detectadas:</span>
              <span class="font-mono text-slate-200">{{ previewData?.columns?.length }} columnas</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-400">Servidor destino:</span>
              <span class="font-mono text-indigo-400 truncate max-w-[240px]">{{ store.apiUrl }}</span>
            </div>
          </div>

          <!-- Alerta de Truncate si está marcado -->
          <div v-if="truncateBefore" class="flex items-start gap-2.5 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] leading-relaxed">
            <AlertTriangle class="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <span class="font-bold text-rose-200">PELIGRO - Vaciado Previo (TRUNCATE):</span> Has seleccionado vaciar la tabla antes de importar. Todos los registros actuales en <span class="font-mono font-bold">{{ targetTable.trim().toUpperCase() }}</span> serán eliminados de forma irreversible.
            </div>
          </div>

          <!-- Advertencia general de base de datos -->
          <div v-else class="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] leading-relaxed">
            <AlertCircle class="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span class="font-semibold text-amber-200">Atención:</span> Los registros se insertarán por lotes directamente en la base de datos de producción/desarrollo seleccionada.
            </div>
          </div>
        </div>

        <!-- Footer Actions -->
        <div class="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
          <button 
            type="button"
            @click="showImportConfirmModal = false"
            class="w-full sm:w-auto px-4 py-2.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
          >
            Cancelar
          </button>
          <button 
            type="button"
            @click="confirmAndExecuteImport" 
            :disabled="isExecutingImport"
            class="w-full sm:w-auto px-5 py-2.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/25 transition flex items-center justify-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
          >
            <CheckCircle class="w-4 h-4" />
            <span>Confirmar e Iniciar Inserción</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { api } from '../services/api';
import { useAdminStore } from '../stores/adminStore';
import { 
  UploadCloud, 
  FileSpreadsheet, 
  Eye, 
  CheckCircle, 
  AlertTriangle, 
  AlertCircle, 
  X 
} from '@lucide/vue';

const store = useAdminStore();
const isDragging = ref(false);
const selectedFile = ref(null);
const isPreviewing = ref(false);
const previewData = ref(null);
const targetTable = ref('');
const truncateBefore = ref(false);
const isAtomic = ref(true);
const isExecutingImport = ref(false);
const showImportConfirmModal = ref(false);
const isRawTextMode = ref(false);
const rawTextColumn = ref('CADENA');
const columnMapping = ref({});

async function inspectFile(file) {
  selectedFile.value = file;
  previewData.value = null;

  if (!file) return;

  const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');
  if (!isExcel) {
    try {
      const slice = await file.slice(0, 2048).text();
      const firstLine = slice.split(/\r?\n/)[0] || '';
      // Si la primera línea no tiene delimitadores estándar (; , \t) o contiene espacios y es larga:
      if (!firstLine.includes(';') && !firstLine.includes(',') && !firstLine.includes('\t')) {
        isRawTextMode.value = true;
        rawTextColumn.value = 'CADENA';
        if (!targetTable.value) {
          targetTable.value = 'TMP_CADENA';
        }
      } else {
        isRawTextMode.value = false;
      }
    } catch {
      isRawTextMode.value = false;
    }
  } else {
    isRawTextMode.value = false;
  }
}

function handleDrop(e) {
  isDragging.value = false;
  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
    inspectFile(e.dataTransfer.files[0]);
  }
}

function handleFileChange(e) {
  if (e.target.files && e.target.files[0]) {
    inspectFile(e.target.files[0]);
  }
}

async function uploadAndPreview() {
  if (!selectedFile.value) return;
  isPreviewing.value = true;
  try {
    let fileToSend = selectedFile.value;

    if (isRawTextMode.value) {
      const text = await selectedFile.value.text();
      const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
      const col = (rawTextColumn.value.trim() || 'CADENA').toUpperCase();
      const csvContent = col + '\n' + lines.join('\n');
      fileToSend = new File([csvContent], `${selectedFile.value.name}.csv`, { type: 'text/csv' });
    }

    const res = await api.previewImportFile(fileToSend);
    previewData.value = res;

    const mapping = {};
    if (res.columns) {
      res.columns.forEach(col => {
        mapping[col] = isRawTextMode.value ? (rawTextColumn.value.trim() || 'CADENA').toUpperCase() : col;
      });
    }
    columnMapping.value = mapping;

    if (isRawTextMode.value && !targetTable.value) {
      targetTable.value = 'TMP_CADENA';
    }
  } catch (err) {
    alert(`❌ Error al analizar archivo: ${err.message}`);
  } finally {
    isPreviewing.value = false;
  }
}

function promptImportConfirm() {
  if (!previewData.value || !targetTable.value.trim()) return;
  showImportConfirmModal.value = true;
}

async function confirmAndExecuteImport() {
  showImportConfirmModal.value = false;
  await executeImport();
}

async function executeImport() {
  if (!previewData.value || !targetTable.value.trim()) return;
  isExecutingImport.value = true;

  try {
    const mapping = {};
    for (const col of previewData.value.columns) {
      mapping[col] = (columnMapping.value[col] || col).trim().toUpperCase();
    }

    const payload = {
      uploadId: previewData.value.uploadId,
      tableName: targetTable.value.trim().toUpperCase(),
      mapping,
      truncate: truncateBefore.value,
      atomic: isAtomic.value
    };

    const res = await api.executeImport(payload);
    alert(`🎉 Importación completada con éxito:\nFilas insertadas: ${res.inserted || res.rowsInserted || res.totalRows || 'Completado'}\nTabla: ${targetTable.value.toUpperCase()}`);
    selectedFile.value = null;
    previewData.value = null;
    targetTable.value = '';
    columnMapping.value = {};
  } catch (err) {
    alert(`❌ Error durante la importación: ${err.message}`);
  } finally {
    isExecutingImport.value = false;
  }
}
</script>
