import React, { useEffect, useRef, useState, useCallback } from 'react';
import io from 'socket.io-client';
import { SOCKET_URL } from '../utils/api';

const socket = io(SOCKET_URL);

const servers = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun.services.mozilla.com' }
    ]
};

export default function VideoChat({ sessionId }) {
    const [callAccepted, setCallAccepted] = useState(false);
    const [mediaError, setMediaError] = useState('');
    const myVideo = useRef();
    const peerVideo = useRef();
    const peerConnection = useRef();
    const localStream = useRef();

    const createPeerConnection = useCallback((stream) => {
        if (peerConnection.current) return;

        const pc = new RTCPeerConnection(servers);
        peerConnection.current = pc;

        if (stream) {
            stream.getTracks().forEach((track) => {
                pc.addTrack(track, stream);
            });
        }

        pc.ontrack = (event) => {
            if (peerVideo.current) {
                peerVideo.current.srcObject = event.streams[0];
            }
        };

        pc.onicecandidate = (event) => {
            if (event.candidate) {
                socket.emit('ice-candidate', { room: sessionId, candidate: event.candidate });
            }
        };
    }, [sessionId]);

    useEffect(() => {
        let currentStream = null;

        // Get user media (Audio/Video)
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
            navigator.mediaDevices.getUserMedia({ video: true, audio: true })
                .then((stream) => {
                    currentStream = stream;
                    localStream.current = stream;
                    if (myVideo.current) {
                        myVideo.current.srcObject = stream;
                    }
                })
                .catch((err) => {
                    console.warn('Could not access video+audio, trying audio only:', err);
                    navigator.mediaDevices.getUserMedia({ video: false, audio: true })
                        .then((stream) => {
                            currentStream = stream;
                            localStream.current = stream;
                        })
                        .catch(() => {
                            setMediaError('Camera/mic not detected or access denied.');
                        });
                });
        } else {
            setMediaError('Media devices not supported in this browser.');
        }

        socket.emit('join-room', sessionId);

        const handleOffer = async (offer) => {
            if (!peerConnection.current) {
                createPeerConnection(localStream.current);
            }
            if (peerConnection.current && (peerConnection.current.signalingState === 'stable' || peerConnection.current.signalingState === 'have-local-offer')) {
                await peerConnection.current.setRemoteDescription(new RTCSessionDescription(offer));
                const answer = await peerConnection.current.createAnswer();
                await peerConnection.current.setLocalDescription(answer);
                socket.emit('answer', { room: sessionId, answer });
                setCallAccepted(true);
            }
        };

        const handleAnswer = async (answer) => {
            if (peerConnection.current && peerConnection.current.signalingState === 'have-local-offer') {
                await peerConnection.current.setRemoteDescription(new RTCSessionDescription(answer));
                setCallAccepted(true);
            }
        };

        const handleCandidate = async (candidate) => {
            if (peerConnection.current) {
                try {
                    await peerConnection.current.addIceCandidate(new RTCIceCandidate(candidate));
                } catch (e) {
                    console.error('Error adding received ice candidate', e);
                }
            }
        };

        socket.on('offer', handleOffer);
        socket.on('answer', handleAnswer);
        socket.on('ice-candidate', handleCandidate);

        // Cleanup: Stops camera/mic hardware and closes connection when component unmounts
        return () => {
            socket.off('offer', handleOffer);
            socket.off('answer', handleAnswer);
            socket.off('ice-candidate', handleCandidate);

            if (currentStream) {
                currentStream.getTracks().forEach(track => track.stop());
            }
            if (localStream.current) {
                localStream.current.getTracks().forEach(track => track.stop());
            }

            if (peerConnection.current) {
                peerConnection.current.close();
                peerConnection.current = null;
            }
        };
    }, [sessionId, createPeerConnection]);

    const startCall = async () => {
        createPeerConnection(localStream.current);

        if (peerConnection.current && peerConnection.current.signalingState === 'stable') {
            const offer = await peerConnection.current.createOffer();
            await peerConnection.current.setLocalDescription(offer);
            socket.emit('offer', { room: sessionId, offer });
        }
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', background: '#1e1e1e', padding: '10px', borderRadius: '8px' }}>
            <h4 style={{ color: '#fff', margin: '0 0 5px 0' }}>Live Video Stream</h4>
            <div style={{ display: 'flex', gap: '10px' }}>
                <video ref={myVideo} autoPlay playsInline muted style={{ width: '150px', height: '100px', background: '#000', borderRadius: '4px', objectFit: 'cover' }} />
                <video ref={peerVideo} autoPlay playsInline style={{ width: '150px', height: '100px', background: '#000', borderRadius: '4px', objectFit: 'cover' }} />
            </div>
            {mediaError && <span style={{ color: '#ff7b72', fontSize: '11px' }}>{mediaError}</span>}
            {!callAccepted && (
                <button onClick={startCall} style={{ background: '#5624d0', color: '#fff', border: 'none', padding: '6px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
                    Connect Video Call
                </button>
            )}
        </div>
    );
}
