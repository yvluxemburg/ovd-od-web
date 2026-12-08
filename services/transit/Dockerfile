FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY relay.py timetable.py kv6.py .
ENV OVD_TRANSIT_HOST=0.0.0.0 PYTHONUNBUFFERED=1
USER 65534
EXPOSE 8787
CMD ["python", "relay.py"]
