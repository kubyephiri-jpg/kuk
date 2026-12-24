export interface RoomRecommendation {
  totalGuests: number;
  roomsNeeded: number;
  message: string;
}

export function recommendRooms(
  numAdults: number,
  numChildren: number,
  roomCapacity: number,
): RoomRecommendation {
  const totalGuests = numAdults + numChildren;
  const capacity = roomCapacity && roomCapacity > 0 ? roomCapacity : 2;
  const roomsNeeded = Math.max(1, Math.ceil(totalGuests / capacity));

  let message = "";
  if (roomsNeeded === 1) {
    message = `This room comfortably fits your party of ${totalGuests}.`;
  } else {
    message = `This room sleeps up to ${capacity}. For your party of ${totalGuests}, we recommend booking ${roomsNeeded} of this room type.`;
  }
  return { totalGuests, roomsNeeded, message };
}
