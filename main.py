from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, UploadFile, File
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel
from typing import Dict, List, Optional
import uuid
import json
from datetime import datetime
from enum import Enum
import os

from sqlalchemy import create_engine, Column, String, Integer, DateTime, ForeignKey, Text
from sqlalchemy.orm import declarative_base, sessionmaker, relationship

DATABASE_URL = "sqlite:///./chatroom.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    status = Column(String, default="offline")
    created_at = Column(DateTime, default=datetime.utcnow)
    messages = relationship("Message", back_populates="user")


class Message(Base):
    __tablename__ = "messages"
    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"))
    content = Column(Text)
    msg_type = Column(String, default="text")
    timestamp = Column(DateTime, default=datetime.utcnow)
    user = relationship("User", back_populates="messages")


class GiftType(str, Enum):
    CLAP = "clap"
    FLOWER = "flower"
    BALLOON = "balloon"
    LIKE = "like"
    CAKE = "cake"


Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


app = FastAPI()

os.makedirs("uploads", exist_ok=True)
os.makedirs("static", exist_ok=True)

app.mount("/static", StaticFiles(directory="static"), name="static")
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")


class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}

    async def connect(self, user_id: str, websocket: WebSocket):
        await websocket.accept()
        self.active_connections[user_id] = websocket

    def disconnect(self, user_id: str):
        if user_id in self.active_connections:
            del self.active_connections[user_id]

    async def broadcast(self, message: dict):
        for connection in self.active_connections.values():
            await connection.send_text(json.dumps(message))


manager = ConnectionManager()


class UserLogin(BaseModel):
    username: str


@app.post("/api/login")
def login(user: UserLogin):
    db = next(get_db())
    existing_user = db.query(User).filter(User.username == user.username).first()
    if existing_user:
        user_id = existing_user.id
    else:
        user_id = str(uuid.uuid4())
        new_user = User(id=user_id, username=user.username, status="online")
        db.add(new_user)
        db.commit()
        user_id = new_user.id
    return {"user_id": user_id, "username": user.username}


@app.get("/api/users")
def get_users():
    db = next(get_db())
    users = db.query(User).all()
    return [{"id": u.id, "username": u.username, "status": u.status} for u in users]


@app.get("/api/messages")
def get_messages():
    db = next(get_db())
    messages = db.query(Message).order_by(Message.timestamp.asc()).all()
    result = []
    for msg in messages:
        user = db.query(User).filter(User.id == msg.user_id).first()
        result.append({
            "id": msg.id,
            "username": user.username if user else "Unknown",
            "content": msg.content,
            "msg_type": msg.msg_type,
            "timestamp": msg.timestamp.isoformat()
        })
    return result


@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...)):
    file_id = str(uuid.uuid4())
    ext = os.path.splitext(file.filename)[1]
    filename = f"{file_id}{ext}"
    file_path = os.path.join("uploads", filename)
    with open(file_path, "wb") as buffer:
        content = await file.read()
        buffer.write(content)
    return {"file_url": f"/uploads/{filename}", "filename": file.filename}


@app.websocket("/ws/{user_id}")
async def websocket_endpoint(websocket: WebSocket, user_id: str):
    db = next(get_db())
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        await websocket.close()
        return

    user.status = "online"
    db.commit()
    await manager.connect(user_id, websocket)

    await manager.broadcast({
        "type": "system",
        "message": f"{user.username} 进入了聊天室",
        "timestamp": datetime.utcnow().isoformat(),
        "users": await get_users_status_list()
    })

    try:
        while True:
            data = await websocket.receive_text()
            message_data = json.loads(data)
            msg_type = message_data.get("type", "text")

            if msg_type == "gift":
                gift = message_data.get("gift")
                await manager.broadcast({
                    "type": "gift",
                    "username": user.username,
                    "gift": gift,
                    "timestamp": datetime.utcnow().isoformat()
                })
            else:
                content = message_data.get("content", "")
                msg_id = str(uuid.uuid4())
                new_msg = Message(id=msg_id, user_id=user_id, content=content, msg_type=msg_type)
                db.add(new_msg)
                db.commit()

                await manager.broadcast({
                    "id": msg_id,
                    "type": msg_type,
                    "username": user.username,
                    "content": content,
                    "timestamp": datetime.utcnow().isoformat()
                })

    except WebSocketDisconnect:
        manager.disconnect(user_id)
        user.status = "offline"
        db.commit()
        await manager.broadcast({
            "type": "system",
            "message": f"{user.username} 离开了聊天室",
            "timestamp": datetime.utcnow().isoformat(),
            "users": await get_users_status_list()
        })


async def get_users_status_list():
    db = next(get_db())
    users = db.query(User).all()
    return [{"id": u.id, "username": u.username, "status": u.status} for u in users]


@app.get("/")
def read_root():
    return FileResponse("static/index.html")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=9000, reload=True)
