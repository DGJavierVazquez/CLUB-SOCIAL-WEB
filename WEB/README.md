# Club Social Rugby La Rioja — sitio institucional

Primera versión visual de la web institucional One Page.

## Contenido
- `index.html`: estructura de la página.
- `styles.css`: identidad visual y diseño responsive.
- `app.js`: menú móvil y año automático del pie.
- `assets/img/`: escudos y fotografías institucionales suministradas.

## Probar localmente
1. Abrir esta carpeta en Visual Studio Code.
2. Abrir `index.html` en el navegador, o utilizar la extensión Live Server.

No requiere instalación de dependencias ni compilación.

## Publicación prevista
El sitio está preparado como sitio estático para Cloudflare Pages conectado a un repositorio de GitHub. Para la primera publicación, usar la carpeta raíz del proyecto como directorio de salida y no configurar comando de build.

## Próxima etapa
La agenda deportiva está presentada visualmente como sección pendiente de carga. Todavía no está conectada a una base de datos ni incluye el panel administrativo. La siguiente etapa será implementar Cloudflare Workers + D1 y autenticación segura para que un único administrador pueda crear, editar y publicar partidos y resultados.

## Datos institucionales incluidos
- Rugby del Club Social: inicio el 25 de mayo de 1986.
- Club Social: fundado en 1906.
- Categorías: infantiles (4 a 14 años), juveniles (15 a 18 años, femenino y masculino), plantel superior femenino y masculino.
- WhatsApp: +54 9 380 485 0583.
- Instagram: https://www.instagram.com/clubsocialrugby/
- Facebook: https://www.facebook.com/csrlarioja
- Ubicación: https://maps.app.goo.gl/GnZWDHU5mccGAMeN9

Los textos institucionales se basan en la documentación entregada. Los horarios de entrenamiento no se publicaron en esta primera versión.


## Cambiar las fotografías
Para reemplazar una imagen, copiá la nueva fotografía dentro de `assets/img/` y conservá exactamente el nombre del archivo que utiliza la web. Podés reemplazar el archivo existente (aceptando sobrescribirlo) sin tocar el código.

- `cancha-portada.jpg`: fotografía principal de la portada.
- `comunidad.jpg`: fotografía de la sección de historia e identidad.
- `rugby-infantil.jpg`: tarjeta de Infantiles.
- `formacion.jpg`: tarjeta de Juveniles masculino.
- `rugby-femenino.jpg`: tarjeta de Rugby Femenino.
- `plantel-superior.jpg`: tarjeta de Plantel Superior masculino.
- `line-out.jpg`: fotografía de la sección Nuestra Casa.

Usá JPG o JPEG y procurá que la imagen nueva tenga una proporción similar a la que reemplaza. Si querés cambiar el nombre del archivo, también hay que actualizar la ruta correspondiente en `index.html`.


## Sección «Del Social a la Selección»
La sección ya está integrada en `index.html`, con estilos responsive en `styles.css` y las seis fotografías originales en `assets/seleccion/`. No hace falta pegar código manualmente: reemplazá la carpeta completa del sitio por esta versión y probala localmente.

Para cambiar una de las seis fotos, reemplazá el archivo correspondiente dentro de `assets/seleccion/` conservando exactamente su nombre. La navegación incluye el enlace «ORGULLO NACIONAL».


## Integración API — Temporada 2027
La web consulta en modo lectura `https://club-social-rugby-api-2027.dg-javier-vazquez.workers.dev/api/content`.
La agenda se actualiza desde la información publicada en el panel. Las tarjetas de categorías abren una ventana con los datos que estén cargados en la API. La web no contiene ni solicita el token de administración.
