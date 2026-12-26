const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const server = http.createServer((request, response) => {
  const requestPath = decodeURIComponent(request.url.split("?")[0]);
  const relativePath = requestPath === "/" || requestPath.endsWith("/")
    ? `${requestPath}index.html`
    : requestPath;
  const filePath = path.resolve(root, `.${relativePath}`);

  if (!filePath.startsWith(root)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }
    response.writeHead(200);
    response.end(data);
  });
});

server.listen(8000, "127.0.0.1", () => {
  console.log("Payana running at http://localhost:8000");
});
