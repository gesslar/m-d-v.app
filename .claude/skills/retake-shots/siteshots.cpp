// Renders mdv's real MainWindow to PNGs, in both views, for one bundled theme:
// siteshots.exe <theme id>. Linked against mdv's own objects by windows.sh.
//
// One theme per process, because mdv caches the theme it loads.
#include <QApplication>
#include <QEventLoop>
#include <QFile>
#include <QIcon>
#include <QPalette>
#include <QPixmap>
#include <QSettings>
#include <QStyleHints>
#include <QTimer>
#include <cstdio>
#include "DocumentView.h"
#include "MainWindow.h"

static void wait(int ms) {
  QEventLoop loop;
  QTimer::singleShot(ms, &loop, &QEventLoop::quit);
  loop.exec();
}

// Adds a line to a file, and returns what was in it before.
static QByteArray addLine(const QString &path) {
  QFile file(path);
  if(!file.open(QIODevice::ReadWrite)) return {};
  const QByteArray before = file.readAll();
  file.write("\nBring coins for the lockers.\n");
  return before;
}

static void restore(const QString &path, const QByteArray &text) {
  QFile file(path);
  if(file.open(QIODevice::WriteOnly)) file.write(text);
}

int main(int argc, char **argv) {
  QCoreApplication::setAttribute(Qt::AA_DontCreateNativeWidgetSiblings);
  // Settings in a file of our own, leaving the user's in the registry alone.
  QSettings::setDefaultFormat(QSettings::IniFormat);
  QSettings::setPath(QSettings::IniFormat, QSettings::UserScope, "C:/notes/settings");
  QApplication app(argc, argv);
  app.setOrganizationName("gesslar");
  app.setApplicationName("mdv");
  app.setWindowIcon(QIcon(":/icons/mdv.png"));

  const QString dir = "C:/notes/";
  const QString theme = app.arguments().value(1);
  const bool dark = QStringList{"tuxedo", "blackboard", "corporate", "bubblegum-goth"}.contains(theme);
  app.styleHints()->setColorScheme(dark ? Qt::ColorScheme::Dark : Qt::ColorScheme::Light);
  // Windows' default accent, whatever the machine's own is.
  QPalette palette;
  for(const auto role : {QPalette::Highlight, QPalette::Accent}) palette.setColor(role, QColor("#0078d4"));
  app.setPalette(palette);

  bool ok = true;
  for(const bool split : {false, true}) {
    {
      QSettings s;
      s.clear();
      s.setValue("theme/followSystem", false);
      s.setValue("theme/content", theme);
      s.setValue("fonts/prose.size", 12);
      s.setValue("outline/showByDefault", split);
      s.setValue("outline/width", 190);
      s.setValue("properties/expandByDefault", true);
      s.sync();
    }
    MainWindow w;
    // Laid out but never shown: SSH's small virtual screen would cap the size.
    w.setAttribute(Qt::WA_DontShowOnScreen);
    w.resize(split ? QSize(1200, 615) : QSize(900, 665));
    w.show();
    wait(400);
    w.openFile(dir + "route.md");
    if(split) QMetaObject::invokeMethod(&w, "onSplitRight");
    DocumentView *packing = w.openFile(dir + "packing.md");
    if(split && packing) packing->setOutlineVisible(false);
    wait(900);
    // Change route.md behind packing.md, which turns its tab green.
    QByteArray route;
    if(!split) {
      route = addLine(dir + "route.md");
      wait(1500);
    }

    const QString name = (split ? "split-" : "wide-") + theme + ".png";
    const QPixmap shot = w.grab();
    if(!route.isEmpty()) restore(dir + "route.md", route);
    const bool saved = shot.save(dir + name);
    ok = ok && saved;
    printf("windows/%s %dx%d%s\n", qPrintable(name), shot.width(), shot.height(), saved ? "" : " NOT SAVED");
    fflush(stdout);
  }
  return ok ? 0 : 1;
}
