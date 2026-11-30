-- Actualiza el default de coordenadas al preset del voucher triplicado A4.
-- No reescribe arts ya configuradas; solo aplica a altas nuevas.

alter table public.arts
  alter column coordinates_config set default '{
    "order_number": {"x": 88, "y": 731, "size": 9, "maxWidth": 195, "maxLines": 1},
    "item": {"x": 322, "y": 731, "size": 8, "maxWidth": 40, "maxLines": 1},
    "time": {"x": 408, "y": 731, "size": 9, "maxWidth": 48, "maxLines": 1},
    "return_time": {"x": 520, "y": 731, "size": 9, "maxWidth": 48, "maxLines": 1},
    "claim_number": {"x": 95, "y": 712, "size": 9, "maxWidth": 250, "maxLines": 1},
    "date": {"x": 432, "y": 712, "size": 9, "maxWidth": 130, "maxLines": 1},
    "patient_name": {"x": 110, "y": 693, "size": 9, "maxWidth": 240, "maxLines": 1},
    "dni": {"x": 448, "y": 693, "size": 9, "maxWidth": 118, "maxLines": 1},
    "origin": {"x": 168, "y": 674, "size": 8, "maxWidth": 390, "maxLines": 1},
    "destination": {"x": 172, "y": 655, "size": 8, "maxWidth": 386, "maxLines": 1},
    "signature_img": {"x": 90, "y": 604, "width": 230, "height": 42},
    "clarification": {"x": 372, "y": 626, "size": 8, "maxWidth": 185, "maxLines": 1},
    "signer_dni": {"x": 372, "y": 614, "size": 7, "maxWidth": 185, "maxLines": 1},
    "timestamp": {"x": 95, "y": 603, "size": 7, "maxWidth": 190, "maxLines": 1},
    "gps": {"x": 290, "y": 603, "size": 7, "maxWidth": 260, "maxLines": 1},
    "section_offsets": [0, -280, -561]
  }'::jsonb;
