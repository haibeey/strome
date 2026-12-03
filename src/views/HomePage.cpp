#include "HomePage.hpp"

#include <fstream>
#include <sstream>
#include <string>

#include "include/cef_path_util.h"
#include "include/cef_scheme.h"
#include "include/cef_stream.h"
#include "include/wrapper/cef_stream_resource_handler.h"

namespace views {
namespace {

std::string get_executable_dir() {
  CefString path;
  if (!CefGetPath(PK_DIR_EXE, path)) {
    return "";
  }
  return path.ToString();
}

std::string read_file(const std::string &path) {
  std::ifstream file(path, std::ios::binary);
  if (!file.is_open()) {
    return "";
  }

  std::stringstream buffer;
  buffer << file.rdbuf();
  return buffer.str();
}

std::string get_mime_type(const std::string &path) {
  auto ends_with = [&](const std::string &suffix) {
    return path.size() >= suffix.size() &&
           path.compare(path.size() - suffix.size(), suffix.size(), suffix) == 0;
  };
  if (ends_with(".html")) return "text/html";
  if (ends_with(".css")) return "text/css";
  if (ends_with(".js")) return "application/javascript";
  if (ends_with(".svg")) return "image/svg+xml";
  if (ends_with(".png")) return "image/png";
  if (ends_with(".json")) return "application/json";
  return "application/octet-stream";
}

std::string get_request_path(const std::string &url) {
  const std::string prefix = std::string(scheme) + "://ui/";
  if (url.rfind(prefix, 0) != 0) {
    return "menu.html";
  }
  std::string path = url.substr(prefix.size());
  auto query = path.find_first_of("?#");
  if (query != std::string::npos) {
    path = path.substr(0, query);
  }
  if (path.empty() || path == "index.html") {
    path = "menu.html";
  }
  if (path.find("..") != std::string::npos) {
    return "";
  }
  return path;
}

class StromeSchemeHandlerFactory : public CefSchemeHandlerFactory {
public:
  CefRefPtr<CefResourceHandler> Create(CefRefPtr<CefBrowser> browser,
                                       CefRefPtr<CefFrame> frame,
                                       const CefString &scheme_name,
                                       CefRefPtr<CefRequest> request) override {
    const std::string url = request->GetURL().ToString();
    const std::string path = get_request_path(url);
    if (path.empty()) {
      return nullptr;
    }

    const std::string file_path =
        get_executable_dir() + "/../Resources/views/public/" + path;
    const std::string content = read_file(file_path);
    if (content.empty()) {
      return nullptr;
    }

    CefRefPtr<CefStreamReader> stream =
        CefStreamReader::CreateForData(const_cast<char*>(content.data()), content.size());
    return new CefStreamResourceHandler(get_mime_type(path), stream);
  }

private:
  IMPLEMENT_REFCOUNTING(StromeSchemeHandlerFactory);
};

} // namespace

std::string get_menu_html() {
  return read_file(get_executable_dir() + "/../Resources/views/public/menu.html");
}

void Register() {
  CefRegisterSchemeHandlerFactory(scheme, "ui",
                                  new StromeSchemeHandlerFactory());
}

} // namespace views
