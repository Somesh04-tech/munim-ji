# Munim Ji: static single-page app served by nginx.
FROM nginx:1.27-alpine

# Replace nginx's default welcome page with the app, so the root URL shows Munim Ji.
COPY munim-ji.html /usr/share/nginx/html/index.html
COPY munim-ji.html /usr/share/nginx/html/munim-ji.html

EXPOSE 80
