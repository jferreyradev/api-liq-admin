# 📖 Manual de Usuario — api-liq-admin
### Consola de Administración y Gestión para la API de Liquidación de Sueldos y Oracle 11g

---

## 📌 1. Introducción y Acceso
**api-liq-admin** es la plataforma web visual diseñada para administrar, monitorear y probar los servicios de la API de Liquidación de Sueldos conectada a la base de datos Oracle 11g.

### 🔑 Iniciar Sesión
1. Al ingresar a la aplicación se presenta la pantalla de autenticación.
2. **Modo Administrador Total:** Ingresa la clave administrativa (**X-Admin-Key**) configurada en el servidor y pulsa **"Entrar como Administrador"**. Esto habilita la creación/edición de vistas, ejecución de procedimientos, cargas masivas y vaciado de caché.
3. **Modo Solo Lectura:** Permite navegar por el catálogo, consultar datos de vistas y revisar telemetría sin permisos de escritura o ejecución.
4. **Cerrar Sesión:** En el menú lateral pulsa **"Cerrar Sesión"**. Un diálogo te pedirá confirmación y limpiará las claves y datos guardados en el navegador.

---

## 🌐 2. Selector de Entorno (Producción / Local)
En la barra superior (**Navbar**) verás un menú desplegable junto al indicador de estado:
* **Producción (Cloudflare):** `https://api-desa.liqsysonline.com`
* **Desarrollo Local:** `http://localhost:3005`
* El indicador circular (🟢 / 🔴) te informa en tiempo real si el servidor seleccionado está activo y respondiendo correctamente.

---

## 📊 3. Dashboard y Pool de Conexiones
El primer módulo muestra el estado operativo del backend:
* **Uptime y Versión:** Tiempo transcurrido desde el último inicio del servicio y versión de Node.js.
* **Pool de Conexiones Oracle 11g:** Gráfico en vivo de conexiones en uso, abiertas y disponibles. Protege la base de datos asegurando que no se agoten los procesos de Oracle.
* **Estado de Conexión:** Comprueba si la base de datos responde a consultas básicas (`SELECT 1 FROM DUAL`).

---

## 📑 4. Catálogo de Vistas Dinámicas
Permite explorar y consultar las vistas SQL expuestas por la API.

### 🔍 Consultar Datos en Vivo
1. Haz clic en cualquier vista del listado izquierdo (ej: `RECIBOS_LIQUIDACION`).
2. En la pestaña **"Datos en Vivo"** verás los parámetros:
   - **`limit` y `offset`:** Paginación de registros (por defecto 25 filas).
   - **Parámetros Binds (`:param`):** Campos detectados automáticamente que la vista requiere (ej: `:Periodo`, `:Dni`).
   - **`+ Filtrar por otra columna...`:** Selector desplegable para filtrar por cualquier columna adicional que tenga la vista.
3. Haz clic en **"Ejecutar Consulta"** para ver los datos devueltos por Oracle en formato tabular.
4. Puedes copiar la URL completa del endpoint listo para usar con el botón de copiado rápido (`📋`).

### ➕ Crear una Nueva Vista
1. Pulsa el botón **"+ Nueva Vista"** en la parte superior.
2. Elige el método:
   - **Modo SQL:** Escribe una consulta `SELECT` con binds como `:Periodo`. El sistema detectará las columnas y filtros de manera automática.
   - **Modo Tabla/Vista Oracle:** Ingresa el nombre de una tabla física o vista de Oracle (ej: `V_EMPLEADOS_ACTIVOS`). El sistema descubrirá todas sus columnas desde el catálogo de Oracle.
3. Asigna un nombre, descripción y pulsa **"Guardar Vista en Oracle"**.

### 🛠️ Mantenimiento de Vistas
* **Sentencia SQL Reconstruida:** Muestra la sentencia SQL equivalente que genera el backend.
* **Abrir en SQL Studio:** Te lleva la consulta al editor interactivo para experimentar libremente.
* **Vaciar Caché:** Reinicia la memoria RAM del servidor backend y recarga la configuración desde Oracle.
* **Inicializar en Oracle:** Crea o verifica la estructura de almacenamiento (`API_VIEW_MAPPER`) de forma segura e idempotente.

---

## ⚙️ 5. Stored Procedures y Funciones PL/SQL
Permite ejecutar lógica de negocio directamente en la base de datos Oracle.

1. Selecciona la pestaña **"SPs & Funciones"** en el menú lateral.
2. Alterna entre **"Procedimientos (SP)"** y **"Funciones (FN)"**.
3. Selecciona el objeto en la lista (ej: `SP_CALCULO_HABERES`).
4. **Configura los Parámetros (JSON Body):** Edita los valores de entrada en el cuadro de texto.
5. Haz clic en **"Ejecutar en Oracle"**:
   - 🛡️ **Confirmación de Seguridad:** Se abrirá una ventana emergente mostrando el procedimiento, los parámetros que se van a enviar y el servidor destino.
   - Pulsa **"Confirmar y Ejecutar"** para iniciar la llamada.
6. **Resultados:** Observa los valores de salida devueltos por Oracle y el tiempo exacto de ejecución en milisegundos.
7. **Sincronizar desde Oracle:** Consulta el diccionario `ALL_ARGUMENTS` para actualizar la lista de parámetros automáticamente.

---

## 💻 6. SQL Studio
Un entorno interactivo para administradores de base de datos y desarrolladores:
1. Escribe cualquier sentencia de consulta (`SELECT ...`).
2. Pulsa **"Ejecutar Consulta"**.
3. Revisa la tabla de resultados.
4. ¿Te sirvió la consulta y quieres convertirla en un endpoint permanente de la API? Haz clic en **"Guardar como Vista de la API"** para publicarla inmediatamente.

---

## 📥 7. Importador Masivo (Excel / CSV / TXT Delimitado)
Permite subir archivos masivos directamente a tablas de Oracle:
1. **Arrastra y suelta** o selecciona un archivo `.xlsx`, `.xls`, `.csv`, `.tsv` o `.txt`.
   - *Nota sobre archivos de texto (.txt):* Se admiten archivos delimitados por tabulaciones (`\t`), punto y coma (`;`) o comas (`,`). La primera fila debe contener los nombres de las columnas que coincidan con la tabla destino en Oracle. Si es texto plano de una sola columna (ej. `LINEA`), cada renglón se insertará en dicha columna.
2. Haz clic en **"Analizar Archivo"** para previsualizar las columnas y las primeras 10 filas de muestra.
3. Ingresa el **Nombre de la Tabla Destino** en Oracle (ej: `TMP_CARGA_SUELDOS`).
4. Opciones de Carga:
   - **Vaciar tabla antes de importar (TRUNCATE):** Borra los datos existentes antes de cargar los nuevos.
   - **Transacción Atómica Única:** Si falla una sola fila, se revierte toda la operación (rollback).
5. Pulsa **"Iniciar Carga Masiva a Oracle"**:
   - 🛡️ **Confirmación de Seguridad:** Aparecerá un modal resumiendo filas, columnas y advirtiendo en rojo si `TRUNCATE` está activado para evitar pérdidas accidentales de datos.
   - Pulsa **"Confirmar e Iniciar Inserción"**.

---

## ❓ Preguntas Frecuentes y Consejos Rápidos

> [!TIP]
> **¿Cómo comparto un endpoint con otro sistema?**  
> En la sección de **Vistas** o **SPs**, cada elemento tiene un botón de copiar (`📋`). Al presionarlo, obtienes la URL exacta con los parámetros y filtros listos para consumir en Postman, frontend o scripts externos.

> [!IMPORTANT]
> **¿Por qué me pide confirmación antes de ejecutar?**  
> Los Stored Procedures y las importaciones masivas pueden alterar registros o calcular liquidaciones en Oracle. El diálogo de confirmación garantiza que revises los parámetros y el entorno antes de impactar la base de datos.

> [!NOTE]
> **¿Qué hacer si una vista recién creada no aparece?**  
> Pulsa el botón **"Vaciar Caché"** en la parte superior del catálogo de vistas para sincronizar la memoria del servidor.
