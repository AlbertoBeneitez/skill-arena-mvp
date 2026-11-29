"""Builds docs/GUIA_COPIAS_LOCALES_Y_SCALEWAY.pdf: local copies on Windows, GDPR notes and the future Scaleway step.

Run: python3 scripts/build-local-backup-guide-pdf.py
"""
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, Preformatted, SimpleDocTemplate, Spacer, Table, TableStyle

FONT_DIR = "/usr/share/fonts/truetype/dejavu/"
pdfmetrics.registerFont(TTFont("Sans", FONT_DIR + "DejaVuSans.ttf"))
pdfmetrics.registerFont(TTFont("Sans-Bold", FONT_DIR + "DejaVuSans-Bold.ttf"))
pdfmetrics.registerFont(TTFont("Mono", FONT_DIR + "DejaVuSansMono.ttf"))
pdfmetrics.registerFontFamily("Sans", normal="Sans", bold="Sans-Bold", italic="Sans", boldItalic="Sans-Bold")

INK = colors.HexColor("#15171c")
MUTE = colors.HexColor("#5b6270")
SOFT = colors.HexColor("#f3f5e3")
LINE = colors.HexColor("#d9dce2")
WARN = colors.HexColor("#8a4b00")
WARN_BG = colors.HexColor("#fff3e0")
CODE_BG = colors.HexColor("#f4f5f7")

title = ParagraphStyle("title", fontName="Sans-Bold", fontSize=21, leading=26, textColor=INK, spaceAfter=4)
subtitle = ParagraphStyle("subtitle", fontName="Sans", fontSize=10.5, leading=15, textColor=MUTE, spaceAfter=10)
h1 = ParagraphStyle("h1", fontName="Sans-Bold", fontSize=15, leading=19, textColor=INK, spaceBefore=12, spaceAfter=6)
h2 = ParagraphStyle("h2", fontName="Sans-Bold", fontSize=11.5, leading=15, textColor=INK, spaceBefore=6, spaceAfter=3)
body = ParagraphStyle("body", fontName="Sans", fontSize=10, leading=14.5, textColor=INK, spaceAfter=4)
bullet = ParagraphStyle("bullet", parent=body, leftIndent=12, bulletIndent=2, spaceAfter=2)
step = ParagraphStyle("step", parent=body, leftIndent=16, firstLineIndent=-16, spaceAfter=3)
cell = ParagraphStyle("cell", parent=body, fontSize=9, leading=12.5, spaceAfter=0)
cell_b = ParagraphStyle("cell_b", parent=cell, fontName="Sans-Bold")
warn = ParagraphStyle("warn", parent=body, textColor=WARN, spaceAfter=0)
mono = ParagraphStyle("mono", fontName="Mono", fontSize=8, leading=10.5, textColor=INK)

W = 176 * mm


def code(text: str) -> str:
    return f'<font name="Mono" size="9">{escape(text)}</font>'


def p(text):
    return Paragraph(text, body)


def bullets(items):
    return [Paragraph(t, bullet, bulletText="•") for t in items]


def steps(items):
    return [Paragraph(f"{i}.&nbsp;&nbsp;{t}", step) for i, t in enumerate(items, 1)]


def box(text, style=warn, bg=WARN_BG, edge="#f0c27a"):
    t = Table([[Paragraph(text, style)]], colWidths=[W])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), bg), ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor(edge)),
        ("LEFTPADDING", (0, 0), (-1, -1), 8), ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    return t


def codeblock(text):
    t = Table([[Preformatted(text, mono)]], colWidths=[W])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), CODE_BG), ("BOX", (0, 0), (-1, -1), 0.5, LINE),
        ("LEFTPADDING", (0, 0), (-1, -1), 7), ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return t


def table(rows, widths):
    data = [[Paragraph(c, cell_b if i == 0 else cell) for c in r] for i, r in enumerate(rows)]
    t = Table(data, colWidths=[w * mm for w in widths], repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), SOFT), ("GRID", (0, 0), (-1, -1), 0.5, LINE), ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5), ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return t


def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Sans", 7.5)
    canvas.setFillColor(MUTE)
    canvas.drawString(17 * mm, 11 * mm, "Galactic Games · Copias locales, RGPD y Scaleway · 27 de noviembre de 2026")
    canvas.drawRightString(193 * mm, 11 * mm, f"Página {doc.page}")
    canvas.restoreState()


s = []
s += [
    Paragraph("Copias locales, RGPD y guía futura de Scaleway", title),
    Paragraph("Qué se ha hecho el 27 de noviembre de 2026, cómo instalarlo en tu ordenador Windows y cómo añadir una copia "
              "en Scaleway cuando lo decidas. No es asesoramiento legal.", subtitle),
    box("<b>Regla de claves:</b> lo que empieza por " + code("age1") + " es público. Lo que empieza por "
        + code("AGE-SECRET-KEY") + " (tu clave privada) o por " + code("postgresql://") + " no se pega nunca en un chat, "
        "correo ni documento, y la clave privada no se guarda en el ordenador ni en el disco de las copias.",
        body, SOFT, "#c9d36a"),
]

# 1 ─────────────────────────────────────────────────────────────────────────────
s.append(Paragraph("1. Qué se ha hecho", h1))
s.append(Paragraph("Lo que ya existía (desde el 16 de noviembre)", h2))
s += bullets([
    "Cada noche (03:17 UTC) GitHub Actions vuelca la base de Neon, comprueba que el volcado se puede leer, lo cifra con tu "
    "clave pública " + code("age") + " y lo guarda 30 días. Si falla, GitHub te envía un correo.",
    "Neon, en el plan gratis, solo permite volver 6 horas atrás. <b>Corrección:</b> antes te dije que Neon servía como copia "
    "de varios días; no es así en tu plan.",
])
s.append(Paragraph("Lo nuevo", h2))
s += bullets([
    code("ops/windows/copias-locales.ps1") + ": descarga a tu ordenador cada copia nueva de GitHub, comprueba que es un "
    "archivo " + code("age") + " válido, guarda su huella SHA-256 y, si el disco externo marcado está conectado, la copia allí "
    "y comprueba que llegó idéntica.",
    "Conserva las <b>30 copias diarias</b> más recientes y, <b>sin borrar nunca</b>, la primera copia de cada mes, hasta que "
    "se fije el plazo legal de conservación.",
    code("ops/windows/instalar-copias-locales.ps1") + ": crea una tarea programada de Windows que lo ejecuta cada día a las "
    "10:00 y al iniciar sesión. Si el ordenador estaba apagado, se ejecuta al encenderlo.",
    "Avisos en pantalla si no llegan copias nuevas en 48 horas, si una descarga falla, si una copia llega dañada o si llevas "
    "más de 7 días sin conectar el disco externo. Todo queda en " + code("registro.log") + ".",
    "Documentación: " + code("docs/MANUAL_OPERACION.md") + ", " + code("docs/STATE.md") + " y una sección nueva en la guía "
    "de pagos con los requisitos de datos personales (apartado 5).",
])
s.append(Spacer(1, 4))
s.append(box("<b>Sin probar en Windows.</b> Este entorno no tiene PowerShell, así que no he podido ejecutar los scripts. "
             "Están revisados línea a línea, pero el primer paso de la instalación es el modo " + code("-Prueba") + ", que no "
             "descarga ni borra nada. Si algo falla, pásame el mensaje o el " + code("registro.log") + " (no contiene claves)."))

# 2 ─────────────────────────────────────────────────────────────────────────────
s.append(Paragraph("2. Instalación en tu ordenador (una vez, unos 20 minutos)", h1))
s += steps([
    "<b>GitHub CLI.</b> En PowerShell: " + code("winget install GitHub.cli") + ". Cierra y abre otra ventana y escribe "
    + code("gh auth login") + " (GitHub.com › HTTPS › iniciar sesión con el navegador).",
    "<b>age</b> (solo para abrir copias): " + code("winget install FiloSottile.age") + ". Si ya lo instalaste para crear "
    "la clave, sáltate este paso.",
    "<b>Scripts.</b> Crea la carpeta " + code("%USERPROFILE%\\GalacticGames\\scripts") + " y copia en ella los dos archivos "
    "de " + code("ops/windows/") + ". Si los descargaste de internet, dentro de esa carpeta: " + code("Unblock-File *.ps1") + ".",
    "<b>Disco externo.</b> Crea en su raíz un archivo vacío llamado " + code("GALACTIC-COPIAS.txt") + ". Así se reconoce "
    "aunque Windows le cambie la letra.",
    "<b>Prueba.</b> En la carpeta de los scripts: " + code("powershell -NoProfile -ExecutionPolicy Bypass -File copias-locales.ps1 -Prueba")
    + ". Debe listar qué descargaría y mostrar un aviso de Windows. Después, la misma orden sin " + code("-Prueba")
    + " hace la primera descarga real.",
    "<b>Tarea diaria.</b> " + code("powershell -NoProfile -ExecutionPolicy Bypass -File instalar-copias-locales.ps1")
    + ". Si responde «Acceso denegado», abre PowerShell como administrador y repítelo. Para quitarla: la misma orden con "
    + code("-Quitar") + ".",
    "<b>Comprobar la clave, una vez.</b> Con la clave en el USB: " + code("age -d -i E:\\galactic-backup-key.txt -o copia.dump <archivo>.dump.age")
    + " (cambia la letra y el nombre). Si se crea " + code("copia.dump") + ", todo funciona. <b>Borra " + code("copia.dump")
    + " en seguida:</b> está descifrado.",
])
s.append(Paragraph("Dónde queda cada cosa", h2))
s.append(table([
    ["Lugar", "Contenido"],
    [code("%USERPROFILE%\\GalacticGames\\Copias\\diarias"), "Las 30 copias diarias más recientes"],
    [code("...\\Copias\\mensuales"), "La primera copia de cada mes, sin borrar"],
    [code("...\\Copias\\registro.log"), "Qué hizo cada ejecución y cada aviso"],
    [code("...\\Copias\\huellas.txt"), "Huella SHA-256 de cada copia descargada"],
    [code("<disco>:\\GalacticGames\\Copias"), "Lo mismo en el disco externo"],
], [80, 96]))

# 3 ─────────────────────────────────────────────────────────────────────────────
s.append(Paragraph("3. Uso diario y avisos", h1))
s.append(p("No tienes que hacer nada, salvo conectar el disco externo de vez en cuando (por ejemplo, una vez por semana). "
           "Cuando termina de copiar, Windows te dice que ya puedes desconectarlo. <b>Desconéctalo:</b> un disco siempre "
           "conectado lo cifraría también un virus de tipo ransomware."))
s.append(table([
    ["Aviso", "Qué hacer"],
    ["La copia más reciente tiene más de 48 horas", "GitHub › Actions › «Copia de la base de datos». Si sale en rojo, avisa a Claude."],
    ["Hace más de 7 días que no se copia al disco", "Conecta el disco. La copia se hace sola en la siguiente ejecución o al iniciar sesión."],
    ["GitHub CLI no tiene la sesión iniciada", "Ejecuta " + code("gh auth login") + " de nuevo."],
    ["Copia dañada en el disco externo", "Se retira sola. Si se repite, cambia de cable o de disco."],
    ["No se pudo descargar la copia", "Suele ser falta de conexión. Si se repite al día siguiente, pásale el registro a Claude."],
], [70, 106]))
s.append(p("<b>Recuperar datos:</b> sigue el apartado 2 de " + code("docs/MANUAL_OPERACION.md") + ". La copia ya está en "
           + code("diarias\\") + " o " + code("mensuales\\") + "; Claude te guía para restaurarla en una base nueva sin ver tu clave."))

# 4 ─────────────────────────────────────────────────────────────────────────────
s.append(Paragraph("4. Riesgos que asumes con esta primera versión", h1))
s += bullets([
    "<b>Todo en el mismo sitio.</b> Ordenador y disco están en tu casa. Ante un robo o un incendio, solo quedarían las "
    "copias de GitHub de los últimos 30 días. Con dinero real, perder copias antiguas significa no poder reconstruir qué "
    "saldo se debía a cada jugador. Por eso la guía de Scaleway (apartado 6).",
    "<b>Clave privada.</b> Si la pierdes, ninguna copia se puede abrir. Si alguien la obtiene, puede abrirlas todas. "
    "Guárdala en el gestor de contraseñas y en un USB, nunca junto al disco de copias.",
    "<b>Repositorio público.</b> Cualquiera con cuenta de GitHub puede descargar las copias cifradas. Sin la clave no puede "
    "abrirlas. Pasarlo a privado lo evitaría, pero CodeQL dejaría de funcionar sin GitHub Advanced Security (de pago) y "
    "Actions pasaría a contar minutos del cupo gratuito (2.000 al mes en GitHub Free). Es una decisión tuya; no he "
    "cambiado nada.",
    "<b>Cifrado del ordenador.</b> Las copias ya van cifradas, pero al restaurar se crea un archivo descifrado. BitLocker "
    "solo existe en Windows Pro; en Windows Home algunos equipos tienen «Cifrado del dispositivo». Compruébalo en "
    "Configuración › Privacidad y seguridad.",
])

# 5 ─────────────────────────────────────────────────────────────────────────────
s.append(Paragraph("5. RGPD: qué cubre esto y qué falta", h1))
s.append(p("<b>Hoy la base no tiene datos personales sensibles:</b> las cuentas guardan un identificador HMAC del inicio de "
           "sesión, el alias y el avatar. IBAN y nombre del titular llegarán con los pagos reales. Para entonces, la guía de "
           "pagos ya incluye el requisito: tablas separadas, IBAN y nombre cifrados en la aplicación con la clave fuera de la "
           "base, solo los 4 últimos dígitos en pantalla y borrar = anonimizar."))
s.append(Paragraph("Borrador de la entrada del registro de actividades (copias de seguridad)", h2))
s.append(p("Es un borrador para completar y validar; los puntos «a confirmar» no los he podido verificar."))
s.append(table([
    ["Campo", "Contenido"],
    ["Tratamiento", "Copias de seguridad de la base de datos de Galactic Games"],
    ["Responsable", "El propietario (autónomo)"],
    ["Finalidad", "Recuperar los datos ante pérdida, error o ataque"],
    ["Base jurídica", "A confirmar (la obligación de seguridad del art. 32 RGPD es el argumento habitual)"],
    ["Interesados", "Jugadores registrados"],
    ["Datos", "Los de la base: hoy identificador HMAC, alias, avatar, partidas y saldo ficticio; con pagos, también IBAN, "
              "nombre del titular y movimientos"],
    ["Encargados", "GitHub (ejecución y 30 días de copias), Neon (base). Futuro: Scaleway"],
    ["Transferencias fuera de la UE", "GitHub es una empresa de EE. UU. y las copias se guardan allí cifradas. A confirmar cómo "
                                       "documentarlo; Scaleway (UE) sería la alternativa"],
    ["Plazos", "GitHub 30 días; ordenador y disco: 30 diarias y mensuales hasta fijar el plazo legal (10 años solo si "
               "resultas sujeto obligado)"],
    ["Medidas", "Cifrado age de extremo a extremo, clave privada fuera de línea, comprobación de integridad, rotación, "
                "registro de cada ejecución, doble factor en GitHub, Vercel y Google"],
], [42, 134]))
s.append(Paragraph("Pendiente de ti", h2))
s += bullets([
    "Fijar el plazo de conservación y, después, borrar las copias mensuales más antiguas que él.",
    "Aceptar o descargar los contratos de encargado de tratamiento de Neon, Vercel y GitHub y guardarlos.",
    "Política de privacidad y procedimiento para los derechos de los jugadores.",
    "Si hay una brecha (por ejemplo, se filtra la clave privada): notificar a la AEPD en 72 horas.",
    "Decidir si el repositorio pasa a privado antes de guardar datos personales reales.",
])

# 6 ─────────────────────────────────────────────────────────────────────────────
s.append(Paragraph("6. Guía futura: copia en Scaleway (París)", h1))
s.append(p("<b>No está implementado ni contratado.</b> Hazlo antes de guardar IBAN reales o cuando quieras una copia fuera "
           "de casa de más de 30 días. Scaleway es una empresa francesa: contratas dentro de la UE."))
s.append(Paragraph("Coste", h2))
s += bullets([
    "Almacenamiento Standard Multi-AZ: unos 0,0146 €/GB al mes según su página en inglés y 0,01606 €/GB según la italiana, "
    "sin IVA. Compruébalo al contratar. Las subidas son gratis y hay 75 GB de descarga gratis al mes.",
    "Estimación con 1.000 jugadores: unos 0,5–1,6 GB → <b>menos de 0,05 € al mes</b>. Se cobra cada mes según el uso.",
    "Los usuarios nuevos tienen 750 GB gratis durante 90 días.",
    "Cancelar: borrar los objetos y el bucket y cerrar la cuenta. Con el bloqueo de objetos activado, nada se puede borrar "
    "hasta que vence su retención: elige la retención con cuidado.",
])
s.append(Paragraph("Pasos", h2))
s += steps([
    "Crear la cuenta y un proyecto «galactic-games». En la consola, descargar el contrato de tratamiento de datos (DPA) y "
    "guardarlo con tus documentos.",
    "Crear un bucket en <b>París (fr-par)</b>, clase <b>Standard Multi-AZ</b>, con el <b>bloqueo de objetos activado al "
    "crearlo</b> (después no se puede activar). Privado, sin web pública.",
    "Fijar una retención por defecto, por ejemplo 35 días en modo GOVERNANCE. Scaleway solo permite fijarla con AWS CLI u "
    "otra herramienta compatible con S3.",
    "Reglas de ciclo de vida: borrar lo que esté en " + code("diarias/") + " a los 35 días; " + code("mensuales/")
    + " se conserva hasta que fijes el plazo legal.",
    "Crear una clave de API para una aplicación IAM propia («github-copias») con el permiso mínimo de Object Storage en ese "
    "proyecto: escribir objetos, no borrar buckets. Comprueba en la consola el nombre exacto del permiso.",
    "En GitHub › Settings › Secrets and variables › Actions: secretos " + code("SCW_ACCESS_KEY") + " y "
    + code("SCW_SECRET_KEY") + "; variable " + code("SCW_BUCKET") + " con el nombre del bucket.",
    "Pedir a Claude que añada este paso al final de " + code(".github/workflows/db-backup.yml") + " y lo pruebe con «Run workflow»:",
])
s.append(codeblock(
    "      - name: Subir a Scaleway (París)\n"
    "        if: steps.config.outputs.ready == 'true' && vars.SCW_BUCKET != ''\n"
    "        env:\n"
    "          AWS_ACCESS_KEY_ID: ${{ secrets.SCW_ACCESS_KEY }}\n"
    "          AWS_SECRET_ACCESS_KEY: ${{ secrets.SCW_SECRET_KEY }}\n"
    "          AWS_DEFAULT_REGION: fr-par\n"
    "          B: ${{ vars.SCW_BUCKET }}\n"
    "        run: |\n"
    "          ep=https://s3.fr-par.scw.cloud\n"
    "          f=$(ls galactic-games-*.dump.age)\n"
    "          aws s3 cp \"$f\" \"s3://$B/diarias/$f\" --endpoint-url $ep\n"
    "          m=$(date -u +%Y%m)\n"
    "          if ! aws s3 ls \"s3://$B/mensuales/galactic-games-$m\" --endpoint-url $ep > /dev/null; then\n"
    "            aws s3 cp \"$f\" \"s3://$B/mensuales/$f\" --endpoint-url $ep\n"
    "          fi"))
s.append(Spacer(1, 4))
s.append(p("Notas para quien lo implemente: la primera copia de cada mes va a " + code("mensuales/") + " aunque falle el día 1. "
           "Hay que comprobar que la imagen " + code("ubuntu-latest") + " trae AWS CLI. Si las versiones recientes de AWS CLI "
           "dan error de checksum con Scaleway, probar con " + code("AWS_REQUEST_CHECKSUM_CALCULATION=when_required") + "."))
s += steps([
    "Una vez al mes, descargar una copia de Scaleway y restaurarla en una base temporal para confirmar que sirve.",
    "Añadir Scaleway como encargado en el registro de actividades y anotar que los datos quedan en la UE.",
])

s.append(Paragraph("Fuentes", h1))
s += bullets([
    "Scaleway, precios de almacenamiento: scaleway.com/en/pricing/storage (y la versión italiana).",
    "Scaleway, conceptos de Object Storage (endpoint " + code("s3.fr-par.scw.cloud") + ") y bloqueo de objetos: scaleway.com/en/docs/object-storage/.",
    "Scaleway, contratos y DPA: scaleway.com/en/docs/account/how-to/download-scaleway-contracts/.",
    "GitHub, cupo de Actions: docs.github.com/en/billing/concepts/product-billing/github-actions.",
    "Repositorio: " + code(".github/workflows/db-backup.yml") + ", " + code("scripts/db-backup.sh") + ", "
    + code("docs/MANUAL_OPERACION.md") + ", " + code(".github/workflows/codeql.yml") + ".",
])

doc = SimpleDocTemplate(
    "docs/GUIA_COPIAS_LOCALES_Y_SCALEWAY.pdf", pagesize=A4, leftMargin=17 * mm, rightMargin=17 * mm, topMargin=16 * mm,
    bottomMargin=18 * mm, title="Copias locales, RGPD y Scaleway · Galactic Games", author="Galactic Games",
)
doc.build(s, onFirstPage=footer, onLaterPages=footer)
print("wrote docs/GUIA_COPIAS_LOCALES_Y_SCALEWAY.pdf")
